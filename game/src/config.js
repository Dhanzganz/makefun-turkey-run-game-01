// Gobble Rush — tuning and stage data. One place holds every number the
// world and renderer share, so a balance tweak never needs a hunt.
export const VIEW = { width: 1280, height: 720 };
export const GROUND_Y = 604;
export const GRAVITY = 2600;
export const JUMP_VELOCITY = -920;
export const DOUBLE_JUMP_VELOCITY = -820;
export const SLIDE_TIME = 0.55;
export const DASH_TIME = 0.22;
export const DASH_COOLDOWN = 2.6;
export const DASH_SPEED = 980;
export const BASE_SPEED = 390;
export const MAX_SPEED = 660;
export const SPEED_PER_METRE = 0.16;
export const PX_PER_METRE = 40;
export const ESCAPE_DISTANCE = 1500;
export const MAX_LIVES = 3;
export const FARMER_START_GAP = 250;
export const FARMER_LUNGE = 55;
export const FARMER_CATCH_GAP = 46;
export const TURKEY = { x: 220, width: 74, height: 66 };
export const SCORE_CORN = 10;
export const SCORE_FEATHER = 50;
export const SCORE_PIE = 25;
export const COMBO_WINDOW = 2.5;

// Hazard kinds. Each one names how the turkey beats it, so the autopilot
// and the player read the same rules.
export const HAZARD = {
  FENCE: 'fence',
  HAY: 'hay',
  KNIFE: 'knife',
  OVEN: 'oven',
  PUMPKIN: 'pumpkin',
};

// The three legs of the escape. Distance bands, palette and which hazards
// the spawner may use; the kitchen is the hardest leg.
export const STAGES = [
  {
    name: 'THE FARMYARD',
    from: 0,
    skyTop: '#7ec8f7',
    skyBottom: '#ffe9b8',
    hillFar: '#9ccb6a',
    hillNear: '#6faf4a',
    ground: '#c98f4e',
    groundDark: '#a9713a',
    accent: '#e2703a',
    hazards: [HAZARD.FENCE, HAZARD.HAY, HAZARD.PUMPKIN],
    gapMin: 480,
    gapMax: 560,
  },
  {
    name: 'THE BARN',
    from: 500,
    skyTop: '#8a5a3b',
    skyBottom: '#e8a85c',
    hillFar: '#7a4a30',
    hillNear: '#5d3623',
    ground: '#8a5f38',
    groundDark: '#6d4a2b',
    accent: '#f2b134',
    hazards: [HAZARD.FENCE, HAZARD.HAY, HAZARD.KNIFE, HAZARD.PUMPKIN],
    gapMin: 450,
    gapMax: 520,
  },
  {
    name: 'THE KITCHEN',
    from: 1000,
    skyTop: '#5d3a4e',
    skyBottom: '#f2a65e',
    hillFar: '#6b4457',
    hillNear: '#4c2f40',
    ground: '#7d5a68',
    groundDark: '#634652',
    accent: '#ff5a3c',
    hazards: [HAZARD.KNIFE, HAZARD.OVEN, HAZARD.FENCE, HAZARD.PUMPKIN],
    gapMin: 430,
    gapMax: 500,
  },
];
