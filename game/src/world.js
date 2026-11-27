// Gobble Rush — the simulation. The world owns the turkey, the farmer, the
// hazards and the pickups, and steps them forward in fixed time slices.
// Rendering never touches this state except to read it.
import {
  BASE_SPEED,
  COMBO_WINDOW,
  DASH_COOLDOWN,
  DASH_SPEED,
  DASH_TIME,
  DOUBLE_JUMP_VELOCITY,
  ESCAPE_DISTANCE,
  FARMER_CATCH_GAP,
  FARMER_LUNGE,
  FARMER_START_GAP,
  GRAVITY,
  GROUND_Y,
  HAZARD,
  JUMP_VELOCITY,
  MAX_LIVES,
  MAX_SPEED,
  PX_PER_METRE,
  SCORE_CORN,
  SCORE_FEATHER,
  SCORE_PIE,
  SLIDE_TIME,
  SPEED_PER_METRE,
  STAGES,
  TURKEY,
} from './config.js';
import { makeRandom } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_HIT = 1 << 0;
export const EVENT_PICKUP = 1 << 1;
export const EVENT_STAGE = 1 << 2;
export const EVENT_CAUGHT = 1 << 3;
export const EVENT_ESCAPED = 1 << 4;
export const EVENT_DASH = 1 << 5;

export const STATE_TITLE = 'title';
export const STATE_PLAY = 'play';
export const STATE_CAUGHT = 'caught';
export const STATE_ESCAPED = 'escaped';

function turkeyBox(turkey) {
  // The box follows the turkey: it rises with a jump and flattens for a
  // slide. (An early version always used the grounded box, so a jumping
  // turkey was still "hit" by fences it had clearly cleared.)
  const height = turkey.sliding ? TURKEY.height * 0.55 : TURKEY.height;
  const y = turkey.sliding ? GROUND_Y - height : turkey.y;
  return { x: turkey.x, y, width: TURKEY.width, height };
}

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function stageFor(distance) {
  let stage = STAGES[0];
  for (const candidate of STAGES) {
    if (distance >= candidate.from) stage = candidate;
  }
  return stage;
}

export function createWorld(seed = 7) {
  const random = makeRandom(seed);
  // Cosmetic randomness (particles, popups) draws from its own stream, so
  // the juice never reshuffles the gameplay sequence: the hazard and
  // pickup layout stays exactly the one the seeded run deals.
  const fxRandom = makeRandom(seed * 7919 + 1013);
  const state = {
    seed,
    screen: STATE_TITLE,
    time: 0,
    distance: 0,
    score: 0,
    lives: MAX_LIVES,
    combo: 0,
    comboTimer: 0,
    bestCombo: 0,
    stageIndex: 0,
    stageBanner: 0,
    speed: BASE_SPEED,
    farmerGap: FARMER_START_GAP,
    farmerMood: 0,
    lastHitAt: -10,
    shake: 0,
    flash: 0,
    timeScale: 1,
    comboPulse: 0,
    turkey: {
      x: TURKEY.x,
      y: GROUND_Y - TURKEY.height,
      velocityY: 0,
      grounded: true,
      jumps: 0,
      sliding: false,
      slideTimer: 0,
      dashTimer: 0,
      dashCooldown: 0,
      invulnerable: 0,
      runCycle: 0,
      facing: 1,
      stretch: 0,
      knock: 0,
      dustTimer: 0,
      ghostTimer: 0,
    },
    hazards: [],
    pickups: [],
    particles: [],
    popups: [],
    ghosts: [],
    clouds: [],
    nextSpawnX: 0,
    lastHazardX: -1000,
    spawnIn: 420,
    cornCollected: 0,
    feathersCollected: 0,
    hazardsDodged: 0,
    message: '',
    messageTimer: 0,
  };

  for (let index = 0; index < 7; index += 1) {
    state.clouds.push({ x: random.range(0, 1280), y: random.range(40, 200), scale: random.range(0.6, 1.4), speed: random.range(8, 22) });
  }

  function reset() {
    const fresh = createWorld(state.seed);
    for (const key of Object.keys(fresh.state)) state[key] = fresh.state[key];
    state.screen = STATE_TITLE;
  }

  function start() {
    reset();
    state.screen = STATE_PLAY;
    state.message = 'RUN, GOBBLE, RUN!';
    state.messageTimer = 1.6;
  }

  function burst(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const life = fxRandom.range(0.4, 0.9);
      state.particles.push({
        x,
        y,
        vx: fxRandom.range(-speed, speed),
        vy: fxRandom.range(-speed * 1.2, -speed * 0.2),
        life,
        maxLife: life,
        size: fxRandom.range(3, 8),
        color,
        gravity: 900,
        shape: 'dot',
        rotation: 0,
        spin: 0,
        phase: 0,
      });
    }
  }

  const FEATHER_COLORS = ['#ffffff', '#f2e3c4', '#c98f4e', '#8a5a2e'];

  // Feathers flutter: light, draggy and tumbling, unlike the round dots.
  function featherBurst(x, y, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const life = fxRandom.range(0.7, 1.3);
      state.particles.push({
        x,
        y,
        vx: fxRandom.range(-speed, speed),
        vy: fxRandom.range(-speed * 1.1, -speed * 0.15),
        life,
        maxLife: life,
        size: fxRandom.range(5, 10),
        color: fxRandom.pick(FEATHER_COLORS),
        gravity: 620,
        shape: 'feather',
        rotation: fxRandom.range(0, Math.PI * 2),
        spin: fxRandom.range(-9, 9),
        phase: fxRandom.range(0, Math.PI * 2),
      });
    }
  }

  // Dust hangs low, drifts back against the run and swells as it fades.
  function dustPuff(x, y, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const life = fxRandom.range(0.35, 0.7);
      state.particles.push({
        x: x + fxRandom.range(-8, 8),
        y: y + fxRandom.range(-3, 2),
        vx: fxRandom.range(-speed, speed * 0.3),
        vy: fxRandom.range(-46, -8),
        life,
        maxLife: life,
        size: fxRandom.range(4, 9),
        color: '#d9b98c',
        gravity: -60,
        shape: 'dust',
        rotation: 0,
        spin: 0,
        phase: 0,
      });
    }
  }

  // A floating score note: rises, pops in and fades (render.js draws it).
  function addPopup(x, y, text, color, size = 26) {
    state.popups.push({ x, y, text, color, size, life: 0.85, maxLife: 0.85 });
    if (state.popups.length > 14) state.popups.shift();
  }

  function spawnPickup(kind, x, y) {
    state.pickups.push({ kind, x, y, width: 34, height: 34, bob: random.range(0, Math.PI * 2), taken: false });
  }

  function spawnPattern(x) {
    const stage = stageFor(state.distance);
    const kind = random.pick(stage.hazards);
    const gap = random.range(stage.gapMin, stage.gapMax);
    // A knife needs a clean run-up: the turkey must have landed from
    // whatever it jumped before the blade, so a knife is never dealt
    // closer than 480 px behind the previous hazard. The extra distance
    // is added to the gap after it, or the NEXT pattern would land on
    // top of the knife.
    const spawnX = kind === HAZARD.KNIFE ? Math.max(x, state.lastHazardX + 480) : x;
    state.spawnIn = gap + (spawnX - x);
    state.lastHazardX = spawnX;
    x = spawnX;
    if (kind === HAZARD.FENCE) {
      state.hazards.push({ kind, x, y: GROUND_Y - 62, width: 34, height: 62, passed: false });
      if (random.chance(0.55)) {
        spawnPickup('corn', x + 90, GROUND_Y - 150);
        spawnPickup('corn', x + 140, GROUND_Y - 190);
        spawnPickup('corn', x + 190, GROUND_Y - 150);
      }
    } else if (kind === HAZARD.HAY) {
      state.hazards.push({ kind, x, y: GROUND_Y - 74, width: 64, height: 74, passed: false });
      spawnPickup('corn', x + 100, GROUND_Y - 170);
      spawnPickup('corn', x + 150, GROUND_Y - 170);
    } else if (kind === HAZARD.KNIFE) {
      // A carving knife chops down on a board on a fixed cycle: it is
      // safe to run under while the blade is up, and safe to jump over
      // while it is down — but jumping into a raised blade is a hit.
      state.hazards.push({
        kind,
        x,
        y: 0,
        width: 48,
        height: 90,
        passed: false,
        offset: random.range(0, 1.6),
        period: 1.6,
        downTime: 0.55,
        bladeY: 380,
      });
      state.spawnIn += 160;
      spawnPickup('corn', x + 110, GROUND_Y - 60);
    } else if (kind === HAZARD.OVEN) {
      // The oven belches flame on a timer; run past while the flame is out.
      state.hazards.push({
        kind,
        x,
        y: GROUND_Y - 96,
        width: 92,
        height: 96,
        passed: false,
        phase: random.range(0, Math.PI * 2),
        flame: 0,
      });
      if (random.chance(0.5)) spawnPickup('pie', x + 150, GROUND_Y - 60);
    } else if (kind === HAZARD.PUMPKIN) {
      state.hazards.push({ kind, x, y: GROUND_Y - 52, width: 52, height: 52, passed: false, roll: 0 });
      if (random.chance(0.4)) spawnPickup('feather', x + 60, GROUND_Y - 260);
    }
    if (random.chance(0.16)) spawnPickup('corn', x + random.range(240, 380), GROUND_Y - 60);
  }

  function hurtTurkey(events) {
    const turkey = state.turkey;
    if (turkey.invulnerable > 0 || turkey.dashTimer > 0) return events;
    state.lives -= 1;
    state.combo = 0;
    state.lastHitAt = state.time;
    state.farmerGap = Math.max(FARMER_CATCH_GAP + 4, state.farmerGap - FARMER_LUNGE);
    state.farmerMood = 1;
    state.shake = 0.5;
    state.flash = 0.35;
    // The hit lands with weight: a beat of slow motion and a visual shove
    // backwards (the knock is drawn, never simulated, so the real
    // collision box stays where the rules put it).
    state.timeScale = 0.3;
    turkey.knock = 30;
    turkey.invulnerable = 1.6;
    featherBurst(turkey.x + 40, turkey.y + 24, 12, 240);
    burst(turkey.x + 40, turkey.y + 20, '#ffffff', 10, 260);
    burst(turkey.x + 40, turkey.y + 20, '#c98f4e', 8, 200);
    addPopup(turkey.x + 36, turkey.y - 18, 'OUCH!', '#ff7a5e', 28);
    if (state.lives <= 0) {
      state.screen = STATE_CAUGHT;
      return events | EVENT_HIT | EVENT_CAUGHT;
    }
    return events | EVENT_HIT;
  }

  function step(dt, input, silent = false) {
    let events = EVENT_NONE;
    const turkey = state.turkey;
    // Slow motion: after a hit the world runs at a fraction of its pace
    // and eases back over the next fraction of a second. Everything below
    // steps by the scaled dt, so trajectories keep their shape — the
    // same jump just hangs in the air a little longer.
    state.timeScale = Math.min(1, state.timeScale + dt * 2.8);
    dt *= state.timeScale;
    state.time += dt;
    state.farmerMood = state.time - state.lastHitAt < 2.2 ? 1 : 0;
    if (state.screen !== STATE_PLAY) {
      for (const cloud of state.clouds) {
        cloud.x -= cloud.speed * dt;
        if (cloud.x < -160) cloud.x = 1280 + random.range(0, 120);
      }
      return events;
    }

    // Speed and distance grow with the run; the stage follows the distance.
    state.speed = Math.min(MAX_SPEED, BASE_SPEED + state.distance * SPEED_PER_METRE);
    const move = state.speed * dt;
    state.distance += move / PX_PER_METRE;
    const stage = stageFor(state.distance);
    const stageIndex = STAGES.indexOf(stage);
    if (stageIndex !== state.stageIndex) {
      state.stageIndex = stageIndex;
      state.stageBanner = 2.2;
      if (!silent) events |= EVENT_STAGE;
    }
    if (state.stageBanner > 0) state.stageBanner -= dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.combo = 0;
    }

    // The farmer never stops, but he is only a slow threat while the
    // turkey runs clean: a few seconds without a stumble and the turkey
    // pulls away again. A hit lets him lunge much closer.
    const farmerGain = 16 + (MAX_SPEED - state.speed) * 0.03;
    state.farmerGap = Math.max(FARMER_CATCH_GAP, state.farmerGap - farmerGain * dt * 0.12);
    if (state.time - state.lastHitAt > 3) {
      state.farmerGap = Math.min(FARMER_START_GAP + 60, state.farmerGap + 12 * dt);
    }
    if (turkey.dashTimer > 0) state.farmerGap = Math.min(FARMER_START_GAP + 60, state.farmerGap + 90 * dt);
    if (state.farmerGap <= FARMER_CATCH_GAP) {
      featherBurst(turkey.x + 37, turkey.y + 24, 14, 260);
      state.screen = STATE_CAUGHT;
      return events | EVENT_CAUGHT;
    }

    // Jump, double jump, slide and dash.
    if (input.jump) {
      if (turkey.grounded) {
        turkey.velocityY = JUMP_VELOCITY;
        turkey.grounded = false;
        turkey.jumps = 1;
        turkey.sliding = false;
        // Takeoff: stretch tall and kick up a ring of dust.
        turkey.stretch = -0.3;
        dustPuff(turkey.x + 34, GROUND_Y - 2, 6, 130);
      } else if (turkey.jumps < 2) {
        turkey.velocityY = DOUBLE_JUMP_VELOCITY;
        turkey.jumps = 2;
        // The flap that buys the second jump shakes feathers loose.
        featherBurst(turkey.x + 30, turkey.y + 56, 6, 150);
        burst(turkey.x + 30, turkey.y + 60, '#fff3c4', 5, 160);
      }
    }
    if (input.slide && turkey.grounded && !turkey.sliding) {
      turkey.sliding = true;
      turkey.slideTimer = SLIDE_TIME;
    }
    if (turkey.sliding) {
      turkey.slideTimer -= dt;
      if (turkey.slideTimer <= 0 || !input.slideHeld) turkey.sliding = false;
    }
    if (input.dash && turkey.dashCooldown <= 0 && turkey.dashTimer <= 0) {
      turkey.dashTimer = DASH_TIME;
      turkey.dashCooldown = DASH_COOLDOWN;
      turkey.ghostTimer = 0;
      events |= EVENT_DASH;
      burst(turkey.x + 10, turkey.y + 30, '#ffe9a8', 10, 220);
    }
    if (turkey.dashCooldown > 0) turkey.dashCooldown -= dt;
    if (turkey.dashTimer > 0) {
      turkey.dashTimer -= dt;
      // A dash leaves afterimages behind: snapshots of the pose that the
      // renderer fades out over a quarter of a second.
      turkey.ghostTimer -= dt;
      if (turkey.ghostTimer <= 0) {
        turkey.ghostTimer = 0.03;
        state.ghosts.push({
          x: turkey.x,
          y: turkey.y,
          cycle: turkey.runCycle,
          pose: turkey.sliding ? 'slide' : !turkey.grounded ? 'jump' : 'run',
          life: 0.24,
          maxLife: 0.24,
        });
        if (state.ghosts.length > 10) state.ghosts.shift();
      }
    }
    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;
    if (state.shake > 0) state.shake -= dt;
    if (state.flash > 0) state.flash -= dt;

    const wasAirborne = !turkey.grounded;
    const impactSpeed = turkey.velocityY;
    turkey.velocityY += GRAVITY * dt;
    turkey.y += turkey.velocityY * dt;
    turkey.runCycle += dt * (turkey.grounded ? state.speed / 34 : 6);
    if (turkey.y >= GROUND_Y - TURKEY.height) {
      turkey.y = GROUND_Y - TURKEY.height;
      turkey.velocityY = 0;
      turkey.grounded = true;
      turkey.jumps = 0;
      if (wasAirborne && impactSpeed > 260) {
        // Landing with weight: a dust burst and a squash, both scaled by
        // how hard the turkey came down.
        dustPuff(turkey.x + 37, GROUND_Y - 2, Math.min(12, 4 + Math.floor(impactSpeed / 110)), 150);
        turkey.stretch = Math.min(0.4, 0.14 + impactSpeed * 0.00022);
        if (impactSpeed > 1050) state.shake = Math.max(state.shake, 0.09);
      }
    } else {
      turkey.grounded = false;
    }
    if (turkey.y < 40) turkey.y = 40;

    // Squash and stretch: on the ground the body springs back to rest;
    // in the air it leans into the arc, tall on the rise, settling as it
    // falls. Purely drawn — the collision box never changes shape.
    if (turkey.grounded) {
      turkey.stretch += (0 - turkey.stretch) * Math.min(1, dt * 12);
    } else {
      const target = Math.max(-0.3, Math.min(0.3, turkey.velocityY * 0.00016));
      turkey.stretch += (target - turkey.stretch) * Math.min(1, dt * 8);
    }
    // Dust kicked up at the feet while running, harder in a slide or dash.
    if (turkey.grounded) {
      turkey.dustTimer -= dt;
      const interval = turkey.dashTimer > 0 ? 0.05 : turkey.sliding ? 0.055 : 0.11;
      if (turkey.dustTimer <= 0) {
        turkey.dustTimer = interval;
        dustPuff(turkey.x + 8, GROUND_Y - 2, turkey.sliding ? 3 : 2, 90);
      }
    }
    if (turkey.knock > 0) turkey.knock = Math.max(0, turkey.knock - 260 * dt);
    if (state.comboPulse > 0) state.comboPulse = Math.max(0, state.comboPulse - dt * 3.2);

    // Spawn hazards and pickups ahead of the turkey: every time the world
    // has scrolled the last gap's worth of pixels, deal a new pattern at
    // the right edge. (The gap is measured in scrolled pixels, never in
    // screen position, so spawning never stalls.)
    const scroll = turkey.dashTimer > 0 ? DASH_SPEED : state.speed;
    state.spawnIn -= scroll * dt;
    if (state.spawnIn <= 0) spawnPattern(1350);
    for (const hazard of state.hazards) {
      hazard.x -= scroll * dt;
      if (hazard.kind === HAZARD.KNIFE) {
        // The blade chops on its cycle: down for downTime of each period.
        // Up it hangs high (clear of a jumping turkey); down it drops
        // onto the board (clear of a turkey at the top of a jump).
        const cycle = (state.time + hazard.offset) % hazard.period;
        const wasDown = hazard.bladeY >= 500;
        hazard.bladeY = cycle < hazard.downTime ? 520 : 250;
        // The slam lands with a puff of board dust and, when the turkey
        // is near enough to hear it, a tremor through the ground.
        if (hazard.bladeY >= 500 && !wasDown && hazard.x > -80 && hazard.x < 1360) {
          dustPuff(hazard.x + 24, GROUND_Y - 38, 5, 90);
          if (Math.abs(hazard.x - turkey.x) < 460) state.shake = Math.max(state.shake, 0.07);
        }
      }
      if (hazard.kind === HAZARD.OVEN) {
        hazard.flame = Math.max(0, Math.sin(hazard.phase * 1.4)) > 0.45 ? 1 : 0;
        // A lit oven throws embers while it is on screen.
        if (hazard.flame && hazard.x > -60 && hazard.x < 1300 && fxRandom.chance(0.35)) {
          const life = fxRandom.range(0.4, 0.8);
          state.particles.push({
            x: hazard.x + fxRandom.range(14, 78),
            y: GROUND_Y - 100,
            vx: fxRandom.range(-14, 14),
            vy: fxRandom.range(-120, -70),
            life,
            maxLife: life,
            size: fxRandom.range(2, 4.5),
            color: fxRandom.pick(['#ffb03a', '#ff7a2e', '#ffd94a']),
            gravity: -140,
            shape: 'dot',
            rotation: 0,
            spin: 0,
            phase: 0,
          });
        }
      }
      if (hazard.kind === HAZARD.PUMPKIN) hazard.roll += scroll * dt * 0.02;
    }
    for (const pickup of state.pickups) {
      pickup.x -= scroll * dt;
      pickup.bob += dt * 4;
    }
    state.hazards = state.hazards.filter((hazard) => hazard.x > -220);
    state.pickups = state.pickups.filter((pickup) => pickup.x > -80 && !pickup.taken);

    // Pickups: corn builds a combo, feathers and pie pay more.
    const box = turkeyBox(turkey);
    for (const pickup of state.pickups) {
      const pickupBox = { x: pickup.x, y: pickup.y + Math.sin(pickup.bob) * 6, width: pickup.width, height: pickup.height };
      if (overlaps(box, pickupBox)) {
        pickup.taken = true;
        state.combo += 1;
        state.comboTimer = COMBO_WINDOW;
        state.bestCombo = Math.max(state.bestCombo, state.combo);
        const multiplier = 1 + Math.min(state.combo - 1, 8) * 0.1;
        let gained;
        if (pickup.kind === 'corn') {
          gained = Math.round(SCORE_CORN * multiplier);
          state.cornCollected += 1;
        } else if (pickup.kind === 'feather') {
          gained = SCORE_FEATHER;
          state.feathersCollected += 1;
        } else {
          gained = SCORE_PIE;
          state.lives = Math.min(MAX_LIVES, state.lives + 1);
        }
        state.score += gained;
        // The points float up off the pickup, and the HUD combo pulses.
        state.comboPulse = 1;
        addPopup(
          pickup.x + 17,
          pickup.y - 8,
          `+${gained}`,
          pickup.kind === 'feather' ? '#ffd94a' : '#fff3c4',
          pickup.kind === 'feather' ? 30 : 24,
        );
        if (state.combo >= 3) {
          addPopup(turkey.x + 36, turkey.y - 24, `COMBO x${state.combo}`, '#ffd94a', 22);
        }
        burst(pickup.x + 17, pickup.y + 17, pickup.kind === 'feather' ? '#ffd94a' : '#ffcf4d', 10, 180);
        events |= EVENT_PICKUP;
      }
    }

    // Hazards: a hit costs a heart and lets the farmer lunge closer.
    for (const hazard of state.hazards) {
      if (hazard.passed) continue;
      let hazardBox;
      if (hazard.kind === HAZARD.KNIFE) {
        hazardBox = { x: hazard.x - 4, y: hazard.bladeY, width: 48, height: 90 };
      } else if (hazard.kind === HAZARD.OVEN) {
        hazardBox = hazard.flame
          ? { x: hazard.x + 6, y: GROUND_Y - 150, width: 80, height: 150 }
          : { x: hazard.x, y: hazard.y, width: hazard.width, height: hazard.height };
      } else {
        hazardBox = { x: hazard.x, y: hazard.y, width: hazard.width, height: hazard.height };
      }
      // Track the closest shave while the hazard crosses the turkey's
      // column: a dodge with a whisker of clearance is a near miss.
      if (box.x < hazardBox.x + hazardBox.width && box.x + box.width > hazardBox.x) {
        const clearance = hazardBox.y - (box.y + box.height);
        if (clearance > 0 && (hazard.minClear === undefined || clearance < hazard.minClear)) {
          hazard.minClear = clearance;
        }
      }
      if (overlaps(box, hazardBox)) {
        events = hurtTurkey(events);
        hazard.passed = true;
        if (state.screen !== STATE_PLAY) return events;
      } else if (hazard.x + hazard.width < turkey.x) {
        hazard.passed = true;
        state.hazardsDodged += 1;
        state.score += 5;
        if (hazard.minClear !== undefined && hazard.minClear < 36) {
          // A whisker-clear dodge gets its own beat: a shout, a tremor
          // and a streak of air off the turkey's tail. The +5 is the
          // same dodge reward as always — only the feedback is new.
          addPopup(turkey.x + 30, turkey.y - 26, 'CLOSE! +5', '#ffe9a8', 25);
          state.shake = Math.max(state.shake, 0.1);
          burst(turkey.x + 60, turkey.y + 30, '#ffffff', 6, 300);
        }
      }
    }

    // Particles drift on, each by its own nature: dots fall, dust drags
    // and feathers flutter down with a sway and a tumble.
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.vy += particle.gravity * dt;
      let drift = particle.vx;
      if (particle.shape === 'feather') {
        particle.vx *= 1 - 1.6 * dt;
        particle.vy = Math.min(particle.vy, 120);
        drift = particle.vx + Math.sin(state.time * 9 + particle.phase) * 26;
        particle.rotation += particle.spin * dt;
      } else if (particle.shape === 'dust') {
        particle.vx *= 1 - 2.2 * dt;
        drift = particle.vx;
      }
      particle.x += drift * dt;
      particle.y += particle.vy * dt;
    }
    state.particles = state.particles.filter((particle) => particle.life > 0);
    // Score popups rise and fade; dash afterimages fade where they fell.
    for (const popup of state.popups) {
      popup.life -= dt;
      popup.y -= 44 * dt;
    }
    state.popups = state.popups.filter((popup) => popup.life > 0);
    for (const ghost of state.ghosts) ghost.life -= dt;
    state.ghosts = state.ghosts.filter((ghost) => ghost.life > 0);
    for (const cloud of state.clouds) {
      cloud.x -= (cloud.speed + state.speed * 0.02) * dt;
      if (cloud.x < -180) {
        cloud.x = 1280 + random.range(0, 140);
        cloud.y = random.range(40, 200);
      }
    }

    // Escape: the forest gate at 1500 metres.
    if (state.distance >= ESCAPE_DISTANCE) {
      state.screen = STATE_ESCAPED;
      state.score += state.lives * 100;
      // The gate greets the turkey with a burst of its own feathers.
      featherBurst(turkey.x + 37, turkey.y + 10, 16, 300);
      burst(turkey.x + 37, turkey.y + 10, '#ffd94a', 12, 280);
      return events | EVENT_ESCAPED;
    }
    return events;
  }

  return { state, reset, start, step, stageFor };
}
