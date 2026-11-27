// Gobble Rush — the loop: read input, step the world, draw the frame.
// A `?shot=` query stages a deterministic screenshot scene instead of
// starting the title screen, so the screenshots are real renders of the
// game's own code.
import { VIEW } from './config.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { render, SCREEN_CAUGHT, SCREEN_ESCAPED, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_CAUGHT, EVENT_DASH, EVENT_ESCAPED, EVENT_HIT, EVENT_PICKUP, EVENT_STAGE, STATE_CAUGHT, STATE_ESCAPED, STATE_PLAY, STATE_TITLE } from './world.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shotName = params.get('shot');
const audio = createAudio();
const world = createWorld(seed);
const state = world.state;

let screen = SCREEN_TITLE;
let best = 0;
try {
  best = Number.parseInt(window.localStorage.getItem('gobble-rush-best') || '0', 10) || 0;
} catch (error) {
  best = 0;
}
let paused = false;
let lastTime = performance.now();
let announced = '';

function setStatus(text) {
  if (text === announced) return;
  announced = text;
  status.textContent = text;
}

function saveBest() {
  if (state.score <= best) return;
  best = state.score;
  try {
    window.localStorage.setItem('gobble-rush-best', String(best));
  } catch (error) {
    // Storage may be unavailable; the best score is a nicety.
  }
}

const input = createInput(canvas, {
  onConfirm() {
    if (screen === SCREEN_TITLE) startGame();
    else if (screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) startGame();
  },
  onTap(nx, ny) {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      startGame();
      return;
    }
    if (screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) {
      startGame();
      return;
    }
    if (screen === SCREEN_PLAY && !paused) {
      // A tap low on the screen slides; anywhere else jumps.
      if (ny > 0.72) pendingSlide = true;
      else pendingJump = true;
    }
  },
});

let pendingJump = false;
let pendingSlide = false;

function startGame() {
  audio.unlock();
  audio.gobble();
  audio.startMusic();
  world.start();
  screen = SCREEN_PLAY;
  paused = false;
  setStatus('The turkey is running! Jump the fences, dodge the knives, outrun the farmer.');
}

function endGame(escaped) {
  saveBest();
  audio.stopMusic();
  if (escaped) {
    audio.fanfare();
    setStatus(`Escaped! Score ${state.score}. Press space to run again.`);
  } else {
    audio.caught();
    setStatus(`Caught after ${Math.floor(state.distance)} metres. Score ${state.score}. Press space to run again.`);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const pressed = input.consume();

  if (pressed.mute) {
    const muted = audio.toggleMute();
    setStatus(muted ? 'Sound off.' : 'Sound on.');
  }
  if (pressed.any) audio.unlock();

  if (screen === SCREEN_TITLE && (pressed.jump || pressed.any)) {
    startGame();
  } else if ((screen === SCREEN_CAUGHT || screen === SCREEN_ESCAPED) && (pressed.jump || pressed.restart)) {
    startGame();
  } else if (screen === SCREEN_PLAY) {
    if (pressed.pause) {
      paused = !paused;
      setStatus(paused ? 'Paused.' : 'Running!');
    }
    if (pressed.restart) startGame();
  }

  if (screen === SCREEN_PLAY && !paused) {
    const stepInput = {
      jump: pressed.jump || pendingJump,
      dash: pressed.dash,
      slide: pressed.slide || pendingSlide,
      slideHeld: pressed.slideHeld || pendingSlide,
    };
    pendingJump = false;
    pendingSlide = false;
    const events = world.step(dt, stepInput);
    if (events & EVENT_HIT) audio.hit();
    if (events & EVENT_PICKUP) {
      if (state.feathersCollected > 0 && events & EVENT_PICKUP) audio.feather();
      else audio.corn(state.combo);
    }
    if (events & EVENT_DASH) audio.dash();
    if (events & EVENT_STAGE) audio.stage();
    if (events & EVENT_CAUGHT) {
      screen = SCREEN_CAUGHT;
      endGame(false);
    } else if (events & EVENT_ESCAPED) {
      screen = SCREEN_ESCAPED;
      endGame(true);
    }
  } else if (screen !== SCREEN_PLAY) {
    // Title and end screens keep their clouds and clocks moving. A paused
    // run steps nothing at all: the world freezes where it stands.
    world.step(dt, { jump: false, dash: false, slide: false, slideHeld: false }, true);
  }

  const drawScreen = screen === SCREEN_PLAY && paused ? SCREEN_PAUSED : screen;
  render(ctx, world, drawScreen, best);
  window.requestAnimationFrame(frame);
}

// A read-only handle for local playtesting (and nothing else reads it).
window.__gobbleRush = {
  world,
  get screen() {
    return screen;
  },
  get best() {
    return best;
  },
};

// A staged screenshot scene renders once and then holds still.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  best = staged.best;
  if (screen === STATE_CAUGHT) {
    state.screen = STATE_CAUGHT;
    saveBest();
  }
  if (screen === STATE_ESCAPED) {
    state.screen = STATE_ESCAPED;
    saveBest();
  }
  if (screen === STATE_PLAY) state.screen = STATE_PLAY;
  if (screen === STATE_TITLE) state.screen = STATE_TITLE;
  render(ctx, world, screen, best);
  document.title = `Gobble Rush — ${shotName}`;
} else {
  setStatus('Gobble Rush. Press space to run from the farmer.');
  window.requestAnimationFrame(frame);
}
