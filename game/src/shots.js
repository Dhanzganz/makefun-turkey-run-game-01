// Gobble Rush — the screenshot scenes behind ?shot=title|play|kitchen|end.
// Each scene plays the real rules forward from a fresh world for a fixed
// number of steps, steered by a simple autopilot, so the frame is what a
// real game looks like and the same seed always gives the same frame.
import { EVENT_CAUGHT, EVENT_ESCAPED, STATE_CAUGHT, STATE_ESCAPED, STATE_PLAY, STATE_TITLE } from './world.js';
import { GROUND_Y, HAZARD, TURKEY } from './config.js';

const STEP = 1 / 60;
const TITLE_SECONDS = 2.5;
const PLAY_SECONDS = 24;
const KITCHEN_SECONDS = 100;
const END_LIMIT_SECONDS = 420;

/** The next hazard the turkey must deal with, if it is close enough. */
function nextThreat(state) {
  let nearest = null;
  for (const hazard of state.hazards) {
    if (hazard.passed || hazard.x + hazard.width < state.turkey.x) continue;
    if (nearest === null || hazard.x < nearest.x) nearest = hazard;
  }
  return nearest;
}

/** The nearest hazard the turkey must jump (or dash) over, if any. */
function nextJumpable(state) {
  let nearest = null;
  for (const hazard of state.hazards) {
    if (hazard.passed || hazard.kind === HAZARD.KNIFE) continue;
    if (hazard.x + hazard.width < state.turkey.x) continue;
    if (nearest === null || hazard.x < nearest.x) nearest = hazard;
  }
  return nearest;
}

/**
 * Steer the turkey: jump the fence, the hay bale and the pumpkin; slide
 * under a swinging knife; dash through the oven's flame when it is lit.
 * The pilot looks only a short way ahead, like a hurried player.
 */
function autopilot(state) {
  const turkey = state.turkey;
  const input = { jump: false, dash: false, slide: false, slideHeld: false };
  // A jumpable hazard right behind a knife must not be missed while the
  // pilot is thinking about the blade: check it first — but only when it
  // is actually in range, or a far-off oven would swallow the knife's
  // decision entirely.
  const jumpable = nextJumpable(state);
  if (jumpable) {
    const jumpGap = jumpable.x - (turkey.x + TURKEY.width);
    if (jumpable.kind === HAZARD.OVEN && jumpGap < 200) {
      if (jumpable.flame && jumpGap < 130 && turkey.dashCooldown <= 0) input.dash = true;
      else if (jumpGap < 140 && turkey.grounded) input.jump = true;
      return input;
    }
    if (jumpGap < 165 && turkey.grounded) {
      input.jump = true;
      return input;
    }
    if (jumpGap < 60 && !turkey.grounded && turkey.jumps < 2) {
      input.jump = true;
      return input;
    }
  }
  const threat = nextThreat(state);
  if (!threat) return input;
  const gap = threat.x - (turkey.x + TURKEY.width);
  if (threat.kind === HAZARD.KNIFE) {
    // The blade chops on a fixed cycle. Check the whole crossing window,
    // not just the arrival instant: the blade is up high (a jumping
    // turkey clears it) and down on the board (a running turkey does
    // not), so down anywhere in the window means jump, and up all the
    // way through means run under it.
    const arrival = Math.max(0, gap / state.speed);
    const crossing = 0.3;
    let downInWindow = false;
    for (let t = arrival; t <= arrival + crossing; t += 0.05) {
      const cycle = (state.time + t + threat.offset) % threat.period;
      if (cycle < threat.downTime) {
        downInWindow = true;
        break;
      }
    }
    if (downInWindow && gap < 160 && turkey.grounded) input.jump = true;
    return input;
  }
  return input;
}

/**
 * Run the world forward until `stop` says enough, or the run ends. The
 * turkey is steered by the autopilot; the caller renders the world after.
 */
function playForward(world, seconds, stop) {
  const state = world.state;
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = world.step(STEP, autopilot(state), true);
    if (events & EVENT_CAUGHT || events & EVENT_ESCAPED) break;
    if (stop && stop(state)) break;
  }
}

export { autopilot };

/**
 * Names: title (the title screen), play (a farmyard run), kitchen (a
 * kitchen run with the farmer close), end (a full escape). Anything else
 * is the title.
 */
export function stageShot(name, world) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let index = 0; index < TITLE_SECONDS / STEP; index += 1) world.step(STEP, { jump: false, dash: false, slide: false, slideHeld: false }, true);
    state.screen = STATE_TITLE;
    return { screen: STATE_TITLE, best: 0 };
  }
  world.start();
  if (name === 'play') {
    playForward(world, PLAY_SECONDS, (current) => current.distance >= 300);
    return { screen: STATE_PLAY, best: state.score };
  }
  if (name === 'kitchen') {
    playForward(world, KITCHEN_SECONDS, (current) => current.distance >= 1080);
    // Make the kitchen frame dramatic: the farmer has almost caught up.
    state.farmerGap = 78;
    state.lives = 2;
    return { screen: STATE_PLAY, best: state.score };
  }
  playForward(world, END_LIMIT_SECONDS, (current) => current.distance >= 1500);
  if (state.screen === STATE_ESCAPED) return { screen: STATE_ESCAPED, best: state.score };
  // The autopilot was caught on the way: show the caught screen instead,
  // which is still a real end of a real run.
  if (state.screen === STATE_CAUGHT) return { screen: STATE_CAUGHT, best: state.score };
  return { screen: STATE_PLAY, best: state.score };
}

export { GROUND_Y };
