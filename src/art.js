'use strict';
// How things are drawn: the canvas, sprites, simple shapes, and the painters of dishes and people.
const VIEW = { width: 360, height: 740 };
const FONT = '"Trebuchet MS", "Segoe UI", Roboto, sans-serif';
const INK = '#4a2640';
const MAX_PIXEL_RATIO = 2;

const canvas = document.getElementById('screen');
const screenContext = canvas.getContext('2d', { alpha: false });
let ctx = screenContext;     // points at a sprite's canvas while that sprite is painted
const camera = { scale: 1, x: 0, y: 0, width: 0, height: 0, ratio: 1, unit: 1 }; // unit: canvas pixels per view unit
function resize() {
  const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
  camera.width = canvas.clientWidth; camera.height = canvas.clientHeight;
  canvas.width = Math.round(camera.width * ratio); canvas.height = Math.round(camera.height * ratio);
  camera.scale = Math.min(camera.width / VIEW.width, camera.height / VIEW.height);
  camera.ratio = ratio; camera.unit = camera.scale * ratio;
  camera.x = Math.round((camera.width - VIEW.width * camera.scale) / 2 * ratio) / ratio;
  camera.y = Math.round((camera.height - VIEW.height * camera.scale) / 2 * ratio) / ratio;
  sprites.clear(); forgetStill();
}

// ----- sprites: every shape and word is painted once, then only copied -----
const sprites = new Map();
// box: [left, top, width, height] around the sprite's own (0, 0), in view units.
function stamp(key, box, paint, x = 0, y = 0) {
  let picture = sprites.get(key);
  if (!picture) {
    if (sprites.size > 500) sprites.clear();
    picture = document.createElement('canvas');
    picture.width = Math.ceil(box[2] * camera.unit); picture.height = Math.ceil(box[3] * camera.unit);
    const before = ctx;
    ctx = picture.getContext('2d');
    ctx.setTransform(camera.unit, 0, 0, camera.unit, -box[0] * camera.unit, -box[1] * camera.unit);
    paint();
    ctx = before;
    sprites.set(key, picture);
  }
  // whole canvas pixels: copied straight, no smoothing to pay for
  const left = Math.round((x + box[0]) * camera.unit) / camera.unit, top = Math.round((y + box[1]) * camera.unit) / camera.unit;
  ctx.drawImage(picture, left, top, picture.width / camera.unit, picture.height / camera.unit);
}

// ----- drawing helpers -----
const mix = (a, b, t) => {
  const p = [a, b].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)));
  return '#' + p[0].map((v, i) => Math.round(v + (p[1][i] - v) * t).toString(16).padStart(2, '0')).join('');
};
const measured = new Map();
function textWidth(value, size) {
  const key = size + ' ' + value;
  if (!measured.has(key)) {
    if (measured.size > 600) measured.clear();
    ctx.font = `bold ${size}px ${FONT}`; measured.set(key, ctx.measureText(value).width);
  }
  return measured.get(key);
}
function text(value, x, y, size, color = '#fff', align = 'center', outline = INK) {
  const margin = size / 5 + 3, width = textWidth(value, size), left = align === 'left' ? 0 : align === 'right' ? -width : -width / 2;
  stamp(`text ${value} ${size} ${color} ${align} ${outline}`, [left - margin, -size * .75 - margin, width + margin * 2, size * 1.5 + margin * 2], () => {
    ctx.font = `bold ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
    if (outline) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = outline; ctx.strokeText(value, 0, 0); }
    ctx.fillStyle = color; ctx.fillText(value, 0, 0);
  }, x, y);
}
function shape(color, points) {
  ctx.fillStyle = color; ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.fill();
}
function roundRect(x, y, w, h, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
function oval(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function curve(points, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(points[0], points[1]); ctx.quadraticCurveTo(points[2], points[3], points[4], points[5]); ctx.stroke();
}
const viewLeft = () => -camera.x / camera.scale - 1, viewWide = () => camera.width / camera.scale + 2;
const viewTop = () => -camera.y / camera.scale - 1, viewBottom = () => (camera.height - camera.y) / camera.scale + 1;
function coverScreen(color, from = viewTop(), to = viewBottom()) { ctx.fillStyle = color; ctx.fillRect(viewLeft(), from, viewWide(), to - from); }

// Dishes stand on (0, 0): their middle at the bottom. Sizes follow TUNING.dishes.
const PAINT_DISH = {
  kerupuk() {
    oval(0, -7, 40, 9, '#f3c98b'); oval(0, -8, 38, 7, '#ffe6b8');
    for (let i = -3; i <= 3; i++) oval(i * 10, -8 + (i % 2) * 2, 3.5, 2, '#dfa861');
  },
  nasi() {
    ctx.fillStyle = '#fffdf6'; ctx.beginPath(); ctx.moveTo(-38, 0);
    ctx.bezierCurveTo(-37, -14, -32, -25, -24, -25); ctx.lineTo(24, -25); ctx.bezierCurveTo(32, -25, 37, -14, 38, 0); // flat top, 48 wide
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d9cdb8'; ctx.lineWidth = 2; ctx.stroke();
    for (const [x, y] of [[-20, -8], [-8, -17], [6, -9], [16, -17], [25, -6], [-2, -5]]) oval(x, y, 3.5, 1.6, '#e3d8c4');
    oval(0, -24, 9, 2.5, '#4caf50');
  },
  sate() {
    ctx.translate(0, 5); // the sticks rest in the dish below
    curve([-50, -5, 0, -5, 52, -5], '#d9b57c', 3); curve([-50, -11, 0, -11, 52, -11], '#d9b57c', 3);
    for (let i = 0; i < 4; i++) { roundRect(-42 + i * 20, -9, 17, 9, 4, '#8a4a22'); roundRect(-38 + i * 20, -15, 17, 9, 4, '#a65d2c'); }
    for (let i = 0; i < 4; i++) oval(-30 + i * 20, -12, 5, 2, '#d98a3d');
  },
  bakso() {
    for (const x of [-20, 0, 20]) { circle(x, -9, 9.5, '#a98a78'); circle(x - 3, -12, 3, '#d5bfb0'); }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-33, -11); ctx.quadraticCurveTo(-26, 0, -14, 0); ctx.lineTo(14, 0); ctx.quadraticCurveTo(26, 0, 33, -11); ctx.closePath(); ctx.fill();
    for (const x of [-10, 11]) { circle(x, -16, 9.5, '#b99a87'); circle(x - 3, -19, 3, '#e0ccbf'); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-32, -11, 64, 4); ctx.fillStyle = '#e2453c'; ctx.fillRect(-27, -6, 54, 3);
  },
  rendang() {
    for (const [x, y, r, color] of [[-20, -8, 14, '#5b2b17'], [18, -8, 15, '#6b341b'], [0, -11, 14, '#7c3e20'], [-10, -14, 8, '#8e4a27']]) oval(x, y, r, r * .72, color);
    for (const [x, y] of [[-22, -12], [6, -17], [20, -11]]) oval(x, y, 4, 2, '#c47a3d');
    shape('#4f9d45', [[-2, -20], [10, -25], [8, -17]]); circle(-12, -16, 2.6, '#e2332f');
  },
  zuppa() {
    shape('#ffffff', [[-23, -20], [23, -20], [18, 0], [-18, 0]]); ctx.strokeStyle = '#d3c6cf'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#7fb6e8'; ctx.fillRect(-21, -12, 42, 4);
    oval(0, -22, 29, 14, '#d9923b'); oval(-2, -25, 23, 9, '#f3bd66');
    curve([-14, -26, -8, -31, -2, -27], '#c47d2c', 2); curve([4, -29, 10, -31, 15, -25], '#c47d2c', 2);
  },
};
const DISH_BOX = [-58, -48, 116, 66];
const TILT_STEP = .04;
function stampDish(kind, x, y, tilt = 0) {
  const turn = Math.round(tilt / TILT_STEP); // each angle is its own picture
  stamp(`${kind} ${turn}`, DISH_BOX, () => { ctx.rotate(turn * TILT_STEP); PAINT_DISH[kind](); }, x, y);
}

// ----- people -----
const LAMP = { x: -10, y: -36 };
function paintCameraman(lit) { // looks left; drawn at the right edge
  roundRect(-6, 20, 52, 74, 14, '#2f3550'); circle(22, 0, 21, '#e8b58c');
  ctx.fillStyle = '#2a2230'; ctx.beginPath(); ctx.arc(22, -4, 22, Math.PI, 0); ctx.fill();
  roundRect(-30, -10, 48, 32, 6, '#20232e'); roundRect(-46, -4, 18, 20, 4, '#3d4355'); circle(-42, 6, 7, '#8fd0ff');
  roundRect(LAMP.x - 3, -24, 6, 16, 2, '#20232e'); // the lamp stands on the camera, free of the head
  circle(LAMP.x, LAMP.y, 9, lit ? '#ff2b2b' : '#6b1f26'); if (lit) circle(LAMP.x - 2, LAMP.y - 3, 3, '#ffd0d0');
}

function paintFace(mood) {
  circle(0, 0, 47, INK); circle(0, 0, 43, mood === 'calm' ? '#a8e6c5' : mood === 'shock' ? '#ff9d9d' : '#ffe0a3');
  circle(0, 4, 30, '#f0b88c');
  ctx.fillStyle = '#2a1b2b'; ctx.beginPath(); ctx.arc(0, -2, 31, Math.PI, 0); ctx.fill(); oval(0, -6, 24, 9, '#f0b88c');
  shape('#2a1b2b', [[-20, -20], [20, -20], [23, -34], [-23, -34]]); // peci
  if (mood === 'calm') {
    curve([-17, 4, -11, -3, -5, 4], INK, 3); curve([5, 4, 11, -3, 17, 4], INK, 3); curve([-14, 14, 0, 29, 14, 14], INK, 3.5);
    circle(-20, 13, 5, '#f58f8f'); circle(20, 13, 5, '#f58f8f');
  } else if (mood === 'shock') {
    for (const x of [-11, 11]) { circle(x, 3, 8, '#fff'); circle(x, 3, 3, INK); } oval(0, 21, 7, 9, INK);
  } else {
    for (const x of [-11, 11]) { circle(x, 2, 7, '#fff'); circle(x, -1, 4, INK); }
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(0, 13, 12, 0, Math.PI); ctx.fill(); oval(4, 23, 6, 6, '#ff6f7d');
  }
}
