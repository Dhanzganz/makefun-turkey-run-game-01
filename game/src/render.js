// Gobble Rush — everything the player sees, drawn on one canvas with plain
// vector shapes. No image files: the turkey, the farmer, the farm and the
// kitchen are all drawn here, in a warm autumn palette.
import { COMBO_WINDOW, GROUND_Y, STAGES, TURKEY, VIEW } from './config.js';
import { stageFor } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';
export const SCREEN_PAUSED = 'paused';

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

// An overshooting ease for things that should pop into place: banners
// and score popups scale in past their size and settle back.
function easeOutBack(t) {
  const c = 1.70158;
  const u = Math.min(1, Math.max(0, t)) - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

// One rolling-hill silhouette drawn as a sum of two sine swells whose
// periods divide the 1280 px tile, so the layer wraps seamlessly while
// it drifts past at its parallax rate.
function drawHillLayer(ctx, color, baseY, ampA, ampB, offset) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-40, VIEW.height);
  for (let screenX = -40; screenX <= VIEW.width + 40; screenX += 28) {
    const worldX = screenX + offset;
    const y = baseY
      + Math.sin((worldX / 1280) * Math.PI * 4) * ampA
      + Math.sin((worldX / 1280) * Math.PI * 2 + 1.3) * ampB;
    ctx.lineTo(screenX, y);
  }
  ctx.lineTo(VIEW.width + 40, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

function drawCloud(ctx, x, y, scale) {
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ellipse(ctx, x, y, 42 * scale, 20 * scale);
  ellipse(ctx, x - 30 * scale, y + 6 * scale, 28 * scale, 15 * scale);
  ellipse(ctx, x + 32 * scale, y + 6 * scale, 30 * scale, 16 * scale);
}

function drawTree(ctx, x, baseY, scale, autumn) {
  ctx.fillStyle = '#6d4a2b';
  ctx.fillRect(x - 5 * scale, baseY - 70 * scale, 10 * scale, 70 * scale);
  const colors = autumn ? ['#e2703a', '#f2b134', '#c94f2e'] : ['#5d8a3c', '#6faf4a'];
  colors.forEach((color, index) => {
    ctx.fillStyle = color;
    ellipse(ctx, x + (index - 1) * 22 * scale, baseY - (78 + index * 16) * scale, 34 * scale, 30 * scale);
  });
}

function drawBarn(ctx, x, baseY, scale) {
  ctx.fillStyle = '#a63d2f';
  ctx.fillRect(x, baseY - 110 * scale, 150 * scale, 110 * scale);
  ctx.fillStyle = '#7e2c22';
  ctx.beginPath();
  ctx.moveTo(x - 8 * scale, baseY - 110 * scale);
  ctx.lineTo(x + 75 * scale, baseY - 168 * scale);
  ctx.lineTo(x + 158 * scale, baseY - 110 * scale);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8dcc3';
  ctx.fillRect(x + 58 * scale, baseY - 62 * scale, 34 * scale, 62 * scale);
  ctx.strokeStyle = '#7e2c22';
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.moveTo(x + 58 * scale, baseY - 62 * scale);
  ctx.lineTo(x + 92 * scale, baseY);
  ctx.moveTo(x + 92 * scale, baseY - 62 * scale);
  ctx.lineTo(x + 58 * scale, baseY);
  ctx.stroke();
}

function drawTurkey(ctx, x, y, scale, cycle, pose, tilt = 0, squash = 0) {
  // pose: 'run' | 'jump' | 'slide' | 'idle' | 'caught'
  // tilt leans the bird into its jump arc; squash is the squash-and-
  // stretch amount (positive squashes flat, negative stretches tall).
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (tilt !== 0) ctx.rotate(tilt);
  if (squash !== 0) ctx.scale(1 + squash * 0.42, 1 - squash * 0.42);
  const bob = pose === 'run' ? Math.sin(cycle) * 3 : 0;
  const legSwing = pose === 'run' ? Math.sin(cycle) * 14 : 0;
  const flat = pose === 'slide' ? 0.62 : 1;
  ctx.translate(0, bob);

  // Tail fan.
  ctx.fillStyle = '#8a5a2e';
  for (let index = -2; index <= 2; index += 1) {
    ctx.save();
    ctx.translate(-26, -6);
    ctx.rotate(index * 0.42 - 0.2);
    ctx.beginPath();
    ctx.ellipse(-16, -22, 9, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = index % 2 === 0 ? '#c98f4e' : '#8a5a2e';
    ctx.restore();
  }
  // Legs.
  ctx.strokeStyle = '#e2703a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  if (pose === 'jump') {
    ctx.beginPath();
    ctx.moveTo(-6, 26); ctx.lineTo(-14, 40);
    ctx.moveTo(8, 26); ctx.lineTo(16, 38);
    ctx.stroke();
  } else if (pose === 'slide') {
    ctx.beginPath();
    ctx.moveTo(-8, 26); ctx.lineTo(-26, 34);
    ctx.moveTo(6, 26); ctx.lineTo(26, 34);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-8, 26); ctx.lineTo(-8 + legSwing, 40);
    ctx.moveTo(8, 26); ctx.lineTo(8 - legSwing, 40);
    ctx.stroke();
  }
  // Body.
  ctx.save();
  ctx.scale(1, flat);
  ctx.fillStyle = '#7a4a26';
  ellipse(ctx, 0, 0, 40, 30);
  ctx.fillStyle = '#9c6b3a';
  ellipse(ctx, -4, -4, 32, 22);
  // Wing.
  ctx.fillStyle = '#5d3623';
  ctx.save();
  ctx.translate(-6, -2);
  ctx.rotate(pose === 'jump' ? -0.9 : -0.15 + Math.sin(cycle) * 0.08);
  ctx.beginPath();
  ctx.ellipse(-4, 0, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  // Neck and head.
  ctx.fillStyle = '#7a4a26';
  ctx.fillRect(22, -52 * flat, 14, 40 * flat);
  ctx.fillStyle = '#8a5a2e';
  ellipse(ctx, 34, -56 * flat, 15, 14);
  // Wattle and beak.
  ctx.fillStyle = '#d9382b';
  ellipse(ctx, 40, -44 * flat, 5, 9);
  ctx.fillStyle = '#f2b134';
  ctx.beginPath();
  ctx.moveTo(46, -58 * flat);
  ctx.lineTo(62, -52 * flat);
  ctx.lineTo(46, -48 * flat);
  ctx.closePath();
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#ffffff';
  ellipse(ctx, 38, -60 * flat, 4.5, 4.5);
  ctx.fillStyle = '#1d1d1d';
  ellipse(ctx, 39.5, -60 * flat, 2.2, 2.2);
  ctx.restore();
}

function drawFarmer(ctx, x, y, scale, cycle, mood, lean = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (lean !== 0) ctx.rotate(lean);
  const swing = Math.sin(cycle) * 12;
  // Legs (running).
  ctx.strokeStyle = '#2f4a7a';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, -34); ctx.lineTo(-6 + swing, 0);
  ctx.moveTo(8, -34); ctx.lineTo(8 - swing, 0);
  ctx.stroke();
  // Overalls and shirt.
  ctx.fillStyle = '#c94f2e';
  ctx.fillRect(-20, -78, 42, 46);
  ctx.fillStyle = '#2f4a7a';
  ctx.fillRect(-20, -58, 42, 26);
  ctx.fillStyle = '#f2b134';
  ctx.fillRect(-20, -58, 42, 5);
  // Arm with the carving knife, raised.
  ctx.strokeStyle = '#c94f2e';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(14, -72); ctx.lineTo(34, -98);
  ctx.stroke();
  ctx.fillStyle = '#d8dde2';
  ctx.save();
  ctx.translate(38, -104);
  ctx.rotate(-0.7);
  ctx.fillRect(-4, -26, 8, 34);
  ctx.beginPath();
  ctx.moveTo(-4, -26); ctx.lineTo(4, -26); ctx.lineTo(0, -40); ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5d3623';
  ctx.fillRect(30, -100, 10, 12);
  // Head, beard and straw hat.
  ctx.fillStyle = '#f2c89b';
  ellipse(ctx, 0, -92, 15, 15);
  ctx.fillStyle = '#e8e0d0';
  ellipse(ctx, 0, -80, 13, 9);
  ctx.fillStyle = '#1d1d1d';
  ellipse(ctx, mood === 1 ? 6 : 4, -96, 2.4, 2.4);
  ellipse(ctx, mood === 1 ? -4 : -6, -96, 2.4, 2.4);
  ctx.fillStyle = '#f2d06b';
  ctx.fillRect(-26, -106, 52, 7);
  ctx.beginPath();
  ctx.moveTo(-18, -106); ctx.lineTo(-14, -128); ctx.lineTo(14, -128); ctx.lineTo(18, -106);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c9a13a';
  ctx.fillRect(-26, -106, 52, 3);
  ctx.restore();
}

function drawCorn(ctx, x, y, bob) {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 5);
  ctx.fillStyle = '#2e7d32';
  ctx.beginPath();
  ctx.moveTo(0, -16); ctx.lineTo(-7, -4); ctx.lineTo(7, -4); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffcf4d';
  ellipse(ctx, 0, 6, 10, 14);
  ctx.fillStyle = '#e8a93c';
  for (let row = -1; row <= 1; row += 1) {
    ctx.fillRect(-7, row * 7 + 2, 14, 2);
  }
  ctx.restore();
}

function drawFeather(ctx, x, y, bob) {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 6);
  ctx.rotate(Math.sin(bob * 0.7) * 0.2);
  ctx.fillStyle = '#ffd94a';
  ctx.beginPath();
  ctx.ellipse(0, -4, 9, 20, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2703a';
  ctx.beginPath();
  ctx.ellipse(0, -8, 4, 12, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a5a2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 14); ctx.lineTo(4, 22);
  ctx.stroke();
  ctx.restore();
}

function drawPie(ctx, x, y, bob) {
  ctx.save();
  ctx.translate(x, y + Math.sin(bob) * 5);
  ctx.fillStyle = '#f2e6c9';
  ctx.beginPath();
  ctx.moveTo(-16, 10); ctx.lineTo(16, 10); ctx.lineTo(4, -14); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e2703a';
  ctx.beginPath();
  ctx.moveTo(-12, 8); ctx.lineTo(12, 8); ctx.lineTo(3, -10); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9382b';
  ellipse(ctx, 0, -2, 4, 4);
  ctx.restore();
}

function drawFence(ctx, x, y, width, height) {
  ctx.fillStyle = '#8a5f38';
  ctx.fillRect(x, y, 8, height);
  ctx.fillRect(x + width - 8, y, 8, height);
  ctx.fillStyle = '#a9713a';
  ctx.fillRect(x - 4, y + 12, width + 8, 9);
  ctx.fillRect(x - 4, y + 34, width + 8, 9);
}

function drawHay(ctx, x, y, width, height) {
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height / 2, width / 2, height / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c98f2e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x + width / 2, y + height / 2, width / 2 - 8, height / 2 - 8, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 10, y + 16); ctx.lineTo(x + width - 10, y + 16);
  ctx.moveTo(x + 8, y + height - 18); ctx.lineTo(x + width - 8, y + height - 18);
  ctx.stroke();
}

function drawKnife(ctx, hazard, time) {
  // A chopping board on legs, with the carving knife above it: the blade
  // slams down on its cycle and rises again.
  const x = hazard.x;
  const bladeY = hazard.bladeY;
  const sway = Math.sin(time * 2 + hazard.offset) * 4;
  ctx.fillStyle = '#6d4a2b';
  ctx.fillRect(x - 14, GROUND_Y - 46, 76, 12);
  ctx.fillRect(x - 8, GROUND_Y - 34, 8, 34);
  ctx.fillRect(x + 54, GROUND_Y - 34, 8, 34);
  ctx.fillStyle = '#e8dcc3';
  ctx.fillRect(x - 14, GROUND_Y - 52, 76, 8);
  // The arm holding the knife.
  ctx.strokeStyle = '#5d3623';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(x + 24, 0);
  ctx.lineTo(x + 24 + sway, bladeY - 58);
  ctx.stroke();
  // The blade.
  ctx.save();
  ctx.translate(x + 24 + sway, bladeY + 30);
  ctx.fillStyle = '#d8dde2';
  ctx.fillRect(-6, -52, 12, 62);
  ctx.beginPath();
  ctx.moveTo(-6, -52); ctx.lineTo(6, -52); ctx.lineTo(0, -72); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3623';
  ctx.fillRect(-6, 10, 12, 18);
  ctx.restore();
  // A glint when the blade is raised.
  if (bladeY < 450) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.moveTo(x + 40, bladeY - 20);
    ctx.lineTo(x + 58, bladeY + 18);
    ctx.lineTo(x + 44, bladeY + 24);
    ctx.lineTo(x + 28, bladeY - 12);
    ctx.closePath();
    ctx.fill();
  }
}

function drawOven(ctx, x, y, width, height, flame, time) {
  if (flame) {
    const flicker = Math.sin(time * 18) * 8;
    ctx.fillStyle = 'rgba(255,120,30,0.85)';
    ctx.beginPath();
    ctx.moveTo(x + 8, y);
    ctx.quadraticCurveTo(x + width / 2, y - 150 - flicker, x + width - 8, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,210,80,0.95)';
    ctx.beginPath();
    ctx.moveTo(x + 22, y);
    ctx.quadraticCurveTo(x + width / 2, y - 100 - flicker, x + width - 22, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#3c3c46';
  roundRect(ctx, x, y, width, height, 8);
  ctx.fill();
  ctx.fillStyle = '#565660';
  roundRect(ctx, x + 8, y + 10, width - 16, 30, 6);
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ellipse(ctx, x + 20, y + 25, 5, 5);
  ctx.fillStyle = '#1d1d22';
  roundRect(ctx, x + 10, y + 48, width - 20, height - 58, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,150,60,0.75)';
  roundRect(ctx, x + 16, y + 54, width - 32, height - 70, 4);
  ctx.fill();
}

function drawPumpkin(ctx, x, y, roll) {
  ctx.save();
  ctx.translate(x + 26, y + 26);
  ctx.rotate(roll);
  ctx.fillStyle = '#e2703a';
  ellipse(ctx, 0, 0, 26, 24);
  ctx.strokeStyle = '#b4501f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 14, 22, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(-3, -30, 6, 10);
  ctx.fillStyle = '#1d1d1d';
  ctx.beginPath();
  ctx.moveTo(-12, -8); ctx.lineTo(-4, -2); ctx.lineTo(-12, 2); ctx.closePath();
  ctx.moveTo(12, -8); ctx.lineTo(4, -2); ctx.lineTo(12, 2); ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawBackground(ctx, state) {
  const stage = stageFor(state.distance);
  const gradient = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, stage.skyTop);
  gradient.addColorStop(0.62, stage.skyBottom);
  gradient.addColorStop(1, '#f7e8c8');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Sun.
  ctx.fillStyle = 'rgba(255,236,170,0.95)';
  ellipse(ctx, 1060, 110, 58, 58);
  ctx.fillStyle = 'rgba(255,214,100,0.9)';
  ellipse(ctx, 1060, 110, 44, 44);
  for (const cloud of state.clouds) drawCloud(ctx, cloud.x, cloud.y, cloud.scale);
  // Hills on two parallax layers: the far ridge barely creeps while the
  // near ridge rolls past at a third of the ground's speed, so the world
  // has depth when it moves.
  const scrollPx = state.distance * 40;
  drawHillLayer(ctx, stage.hillFar, 452, 30, 20, scrollPx * 0.12);
  drawHillLayer(ctx, stage.hillNear, 528, 24, 16, scrollPx * 0.35);
  const parallax = scrollPx % 1280;
  // Farm props drifting past at the far rate.
  for (let index = 0; index < 5; index += 1) {
    const propX = ((index * 340 - parallax * 0.35) % 1500 + 1500) % 1500 - 110;
    if (index % 2 === 0) drawTree(ctx, propX, 545, 1, true);
    else drawBarn(ctx, propX, 548, 0.85);
  }
  // Fence posts.
  ctx.fillStyle = '#8a5f38';
  for (let x = -((state.distance * 40) % 90); x < VIEW.width + 90; x += 90) {
    ctx.fillRect(x, 566, 7, 40);
    ctx.fillRect(x + 30, 574, 60, 6);
  }
  // Ground.
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, GROUND_Y, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = stage.groundDark;
  ctx.fillRect(0, GROUND_Y, VIEW.width, 10);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = -((state.distance * 40) % 64); x < VIEW.width; x += 64) {
    ctx.fillRect(x, GROUND_Y + 34, 34, 5);
    ctx.fillRect(x + 18, GROUND_Y + 72, 26, 5);
  }
  // Grass tufts whip past along the ground line, swaying as they go.
  ctx.strokeStyle = 'rgba(60,40,16,0.35)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = -(scrollPx % 110); x < VIEW.width + 20; x += 110) {
    const sway = Math.sin(state.time * 6 + x * 0.05) * 2;
    ctx.moveTo(x, GROUND_Y + 4);
    ctx.lineTo(x - 4 + sway, GROUND_Y - 10);
    ctx.moveTo(x + 7, GROUND_Y + 4);
    ctx.lineTo(x + 8 + sway, GROUND_Y - 13);
    ctx.moveTo(x + 14, GROUND_Y + 4);
    ctx.lineTo(x + 19 + sway, GROUND_Y - 9);
  }
  ctx.stroke();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const ratio = Math.max(0, particle.life / particle.maxLife);
    if (particle.shape === 'feather') {
      // A tumbling feather: a slim ellipse on a stem, turning as it falls.
      ctx.save();
      ctx.globalAlpha = ratio;
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, particle.size, particle.size * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,58,30,0.6)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-particle.size, 0);
      ctx.lineTo(particle.size, 0);
      ctx.stroke();
      ctx.restore();
    } else if (particle.shape === 'dust') {
      // Dust swells and thins out as it settles.
      const radius = particle.size * (1.8 - ratio * 0.9);
      ctx.globalAlpha = ratio * 0.4;
      ctx.fillStyle = particle.color;
      ellipse(ctx, particle.x, particle.y, radius, radius * 0.72);
    } else {
      ctx.globalAlpha = ratio;
      ctx.fillStyle = particle.color;
      ellipse(ctx, particle.x, particle.y, particle.size, particle.size * 0.7);
    }
  }
  ctx.globalAlpha = 1;
}

// Floating score notes: pop in with an overshoot, then fade as they rise.
function drawPopups(ctx, state) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const popup of state.popups) {
    const age = 1 - popup.life / popup.maxLife;
    const scale = age < 0.16 ? Math.max(0.2, easeOutBack(age / 0.16)) : 1;
    ctx.save();
    ctx.globalAlpha = popup.life < 0.25 ? popup.life / 0.25 : 1;
    ctx.translate(popup.x, popup.y);
    ctx.scale(scale, scale);
    ctx.font = `800 ${popup.size}px "Trebuchet MS", Verdana, sans-serif`;
    ctx.strokeStyle = 'rgba(40,20,8,0.65)';
    ctx.lineWidth = 5;
    ctx.strokeText(popup.text, 0, 0);
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

// Streaks of air at the edges once the run gets fast, and a full set of
// them while dashing: the cheapest speed there is.
function drawSpeedLines(ctx, state) {
  const dashing = state.turkey.dashTimer > 0;
  const intensity = dashing ? 1 : Math.max(0, Math.min(1, (state.speed - 505) / 150));
  if (intensity <= 0) return;
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineWidth = 3;
  for (let index = 0; index < 12; index += 1) {
    const y = 130 + ((index * 157) % 520);
    const travel = (state.time * (1250 + index * 117) + index * 431) % (VIEW.width + 340);
    const x = VIEW.width + 170 - travel;
    const length = (56 + (index % 4) * 24) * (0.6 + intensity * 0.7);
    ctx.globalAlpha = 0.05 + 0.13 * intensity;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - length, y);
    ctx.stroke();
  }
  ctx.restore();
}

function heart(ctx, x, y, size, filled) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 20, size / 20);
  ctx.fillStyle = filled ? '#e63946' : 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.bezierCurveTo(-12, -6, -6, -14, 0, -6);
  ctx.bezierCurveTo(6, -14, 12, -6, 0, 6);
  ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state, best) {
  const stage = stageFor(state.distance);
  ctx.save();
  // Top bar.
  ctx.fillStyle = 'rgba(20,16,12,0.55)';
  roundRect(ctx, 16, 14, 560, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`SCORE ${state.score}`, 34, 34);
  ctx.font = '700 20px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`${Math.floor(state.distance)} m  ·  ${stage.name}`, 34, 62);
  for (let index = 0; index < 3; index += 1) {
    heart(ctx, 500 + index * 30, 34, 26, index < state.lives);
  }
  // Dash meter.
  const dashReady = state.turkey.dashCooldown <= 0;
  ctx.fillStyle = 'rgba(20,16,12,0.55)';
  roundRect(ctx, 16, 88, 200, 26, 12);
  ctx.fill();
  ctx.fillStyle = dashReady ? '#ffd94a' : '#8a8a8a';
  const dashFill = dashReady ? 1 : 1 - state.turkey.dashCooldown / 2.6;
  roundRect(ctx, 22, 93, 188 * dashFill, 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 13px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(dashReady ? 'DASH READY  [SHIFT]' : 'DASH…', 28, 101);
  // Best score.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '700 18px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(`BEST ${Math.max(best, state.score)}`, VIEW.width - 24, 32);
  if (state.combo > 1) {
    // The combo counter punches larger with every pickup, then settles.
    const pulse = 1 + state.comboPulse * 0.35;
    ctx.save();
    ctx.translate(VIEW.width - 24, 62);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd94a';
    ctx.font = '800 22px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`COMBO x${state.combo}`, 0, 0);
    ctx.restore();
    // A thin gold fuse shows how long the combo has left to live.
    const fuse = Math.max(0, state.comboTimer / COMBO_WINDOW);
    ctx.fillStyle = 'rgba(255,217,74,0.85)';
    roundRect(ctx, VIEW.width - 24 - 110 * fuse, 76, 110 * fuse, 5, 2);
    ctx.fill();
  }
  // Farmer proximity bar along the bottom.
  const gapRatio = 1 - (state.farmerGap - 46) / (310 - 46);
  ctx.fillStyle = 'rgba(20,16,12,0.55)';
  roundRect(ctx, 16, VIEW.height - 44, 420, 28, 12);
  ctx.fill();
  ctx.fillStyle = gapRatio > 0.75 ? '#e63946' : gapRatio > 0.45 ? '#f2a65e' : '#7ec850';
  roundRect(ctx, 22, VIEW.height - 39, 408 * gapRatio, 18, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 14px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('FARMER', 28, VIEW.height - 30);
  ctx.textAlign = 'right';
  ctx.fillText(gapRatio > 0.75 ? "HE'S RIGHT BEHIND YOU!" : gapRatio > 0.45 ? 'HE IS CLOSING IN…' : 'KEEP RUNNING!', 430, VIEW.height - 30);
  // Stage banner: pops in with an overshoot, holds, and fades.
  if (state.stageBanner > 0) {
    const bannerAge = 2.2 - state.stageBanner;
    const pop = bannerAge < 0.32 ? Math.max(0.2, easeOutBack(bannerAge / 0.32)) : 1;
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.stageBanner);
    ctx.translate(VIEW.width / 2, 190);
    ctx.scale(pop, pop);
    ctx.textAlign = 'center';
    ctx.font = '800 44px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 8;
    ctx.strokeText(stage.name, 0, 0);
    ctx.fillText(stage.name, 0, 0);
    ctx.restore();
    ctx.globalAlpha = 1;
  }
  // Centre message.
  if (state.messageTimer > 0) {
    ctx.globalAlpha = Math.min(1, state.messageTimer);
    ctx.textAlign = 'center';
    ctx.font = '800 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 7;
    ctx.strokeText(state.message, VIEW.width / 2, 250);
    ctx.fillText(state.message, VIEW.width / 2, 250);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawPanel(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(20,14,10,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fff8e7';
  roundRect(ctx, 300, 110, 680, 500, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  roundRect(ctx, 300, 110, 680, 500, 22);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = '800 58px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText(title, 640, 190);
  ctx.fillStyle = '#3c2a1a';
  ctx.font = '700 24px "Trebuchet MS", Verdana, sans-serif';
  lines.forEach((line, index) => {
    ctx.fillText(line, 640, 250 + index * 40);
  });
  ctx.fillStyle = '#8a5f38';
  ctx.font = '800 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('Press SPACE to run again  ·  R to restart', 640, 250 + lines.length * 40 + 30);
}

function drawTitle(ctx, state, best) {
  drawBackground(ctx, state);
  drawTurkey(ctx, 880, GROUND_Y - 8, 2.1, state.time * 2, 'idle');
  drawFarmer(ctx, 300, GROUND_Y, 1.5, state.time * 6, 0);
  ctx.fillStyle = 'rgba(20,14,10,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94a';
  ctx.font = '800 96px "Trebuchet MS", Verdana, sans-serif';
  ctx.strokeStyle = 'rgba(90,40,10,0.9)';
  ctx.lineWidth = 10;
  ctx.strokeText('GOBBLE RUSH', 640, 200);
  ctx.fillText('GOBBLE RUSH', 640, 200);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('THE GREAT TURKEY ESCAPE', 640, 252);
  ctx.font = '700 22px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Thanksgiving is coming. The farmer is coming faster.', 640, 300);
  ctx.fillText('Outrun him from the farmyard, through the barn, past the kitchen —', 640, 332);
  ctx.fillText('and into the woods, 1,500 metres away.', 640, 364);
  ctx.fillStyle = '#fff8e7';
  roundRect(ctx, 380, 420, 520, 150, 16);
  ctx.fill();
  ctx.fillStyle = '#3c2a1a';
  ctx.font = '700 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.fillText('SPACE / ↑  jump  ·  double-tap to flap twice', 640, 452);
  ctx.fillText('↓  slide under the knife  ·  SHIFT  dash away', 640, 484);
  ctx.fillText('Corn +10  ·  Golden feather +50  ·  Pie heals a heart', 640, 516);
  ctx.fillText('P  pause  ·  M  mute', 640, 548);
  if (best > 0) {
    ctx.fillStyle = '#ffd94a';
    ctx.font = '800 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(`BEST ESCAPE: ${best} POINTS`, 640, 610);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 30px "Trebuchet MS", Verdana, sans-serif';
  const pulse = 0.7 + Math.sin(state.time * 4) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS SPACE TO RUN', 640, 668);
  ctx.globalAlpha = 1;
}

function drawEnd(ctx, state, best, escaped) {
  drawBackground(ctx, state);
  if (escaped) {
    drawTurkey(ctx, 640, GROUND_Y - 8, 1.8, state.time * 2, 'idle');
  } else {
    drawFarmer(ctx, 560, GROUND_Y, 1.6, 0, 1);
    drawTurkey(ctx, 700, GROUND_Y - 8, 1.4, 0, 'caught');
  }
  const title = escaped ? 'ESCAPED!' : 'CAUGHT!';
  const accent = escaped ? '#2e7d32' : '#c94f2e';
  const lines = escaped
    ? [
        'You made it to the woods — Thanksgiving dinner',
        'will have to wait another year.',
        '',
        `Score: ${state.score}   ·   Distance: ${Math.floor(state.distance)} m`,
        `Corn: ${state.cornCollected}   ·   Feathers: ${state.feathersCollected}`,
        `Best combo: x${state.bestCombo}   ·   Hazards dodged: ${state.hazardsDodged}`,
        `Best score: ${Math.max(best, state.score)}`,
      ]
    : [
        'The farmer got you… and the oven was already warm.',
        '',
        `Score: ${state.score}   ·   Distance: ${Math.floor(state.distance)} m`,
        `Corn: ${state.cornCollected}   ·   Feathers: ${state.feathersCollected}`,
        `Best combo: x${state.bestCombo}   ·   Hazards dodged: ${state.hazardsDodged}`,
        `Best score: ${Math.max(best, state.score)}`,
      ];
  drawPanel(ctx, title, lines, accent);
}

export function render(ctx, world, screen, best) {
  const state = world.state;
  const turkey = state.turkey;
  ctx.save();
  if (state.shake > 0) {
    const magnitude = state.shake * 14;
    ctx.translate((Math.random() - 0.5) * magnitude, (Math.random() - 0.5) * magnitude);
  }
  drawBackground(ctx, state);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, best);
    ctx.restore();
    return;
  }
  // Pickups.
  for (const pickup of state.pickups) {
    const y = pickup.y + Math.sin(pickup.bob) * 6;
    if (pickup.kind === 'corn') drawCorn(ctx, pickup.x + 17, y + 17, pickup.bob);
    else if (pickup.kind === 'feather') drawFeather(ctx, pickup.x + 17, y + 17, pickup.bob);
    else drawPie(ctx, pickup.x + 17, y + 17, pickup.bob);
  }
  // Hazards.
  for (const hazard of state.hazards) {
    if (hazard.kind === 'fence') drawFence(ctx, hazard.x, hazard.y, hazard.width, hazard.height);
    else if (hazard.kind === 'hay') drawHay(ctx, hazard.x, hazard.y, hazard.width, hazard.height);
    else if (hazard.kind === 'knife') drawKnife(ctx, hazard, state.time);
    else if (hazard.kind === 'oven') drawOven(ctx, hazard.x, hazard.y, hazard.width, hazard.height, hazard.flame, state.time);
    else if (hazard.kind === 'pumpkin') drawPumpkin(ctx, hazard.x, hazard.y, hazard.roll);
  }
  // Soft shadows ground the runners; the turkey's shrinks and fades as
  // it climbs, which sells the height of the jump.
  const farmerX = turkey.x - state.farmerGap;
  ctx.fillStyle = 'rgba(40,20,8,0.22)';
  ellipse(ctx, farmerX + 12, GROUND_Y + 15, 36, 8);
  const heightAbove = Math.max(0, GROUND_Y - TURKEY.height - turkey.y);
  const shadowScale = Math.max(0.35, 1 - heightAbove / 360);
  ctx.fillStyle = `rgba(40,20,8,${(0.26 * shadowScale).toFixed(3)})`;
  ellipse(ctx, turkey.x + TURKEY.width / 2, GROUND_Y + 15, 42 * shadowScale + 8, 9 * shadowScale + 2);
  // The farmer chases from the left, leaning in as he closes the gap and
  // lunging while his mood lasts after a stumble.
  const lean = state.farmerMood === 1 ? 0.15 : Math.max(0, Math.min(1, (130 - state.farmerGap) / 130)) * 0.09;
  drawFarmer(ctx, farmerX, GROUND_Y, 1.15, state.time * 11, state.farmerMood, lean);
  // Dash afterimages: the poses the turkey just left behind.
  for (const ghost of state.ghosts) {
    ctx.globalAlpha = 0.3 * (ghost.life / ghost.maxLife);
    drawTurkey(ctx, ghost.x + TURKEY.width / 2, ghost.y + TURKEY.height - 4, 1.05, ghost.cycle, ghost.pose);
    ctx.globalAlpha = 1;
  }
  // The turkey.
  const pose = turkey.sliding ? 'slide' : !turkey.grounded ? 'jump' : 'run';
  const blink = turkey.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0;
  if (!blink) {
    const scale = turkey.dashTimer > 0 ? 1.08 : 1;
    const tilt = turkey.grounded ? 0 : Math.max(-0.3, Math.min(0.38, turkey.velocityY * 0.00032));
    drawTurkey(ctx, turkey.x + TURKEY.width / 2 - turkey.knock, turkey.y + TURKEY.height - 4, scale, turkey.runCycle, pose, tilt, turkey.stretch);
  }
  drawParticles(ctx, state);
  drawSpeedLines(ctx, state);
  drawPopups(ctx, state);
  drawHud(ctx, state, best);
  if (state.flash > 0) {
    ctx.fillStyle = `rgba(230,57,70,${state.flash * 0.5})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  // When the farmer is on the turkey's tail, the edges of the world
  // pulse red: danger you can feel before you read the bar.
  if (screen === SCREEN_PLAY && state.farmerGap < 105) {
    const danger = (105 - state.farmerGap) / 105;
    ctx.strokeStyle = `rgba(230,57,70,${(danger * (0.16 + 0.05 * Math.sin(state.time * 9))).toFixed(3)})`;
    ctx.lineWidth = 52;
    ctx.strokeRect(0, 0, VIEW.width, VIEW.height);
  }
  if (screen === SCREEN_PAUSED) {
    ctx.fillStyle = 'rgba(20,14,10,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 64px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.font = '700 24px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('P to resume  ·  R to restart', 640, 390);
  }
  if (screen === SCREEN_CAUGHT) drawEnd(ctx, state, best, false);
  if (screen === SCREEN_ESCAPED) drawEnd(ctx, state, best, true);
  ctx.restore();
}
