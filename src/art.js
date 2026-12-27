'use strict';
// The canvas, the sprites and simple shapes. What the things look like is in drawings.js.
const VIEW = { width: 360, height: 740 };
const { INK, FONT } = ART;
const MAX_PIXEL_RATIO = 2;

const canvas = document.getElementById('screen');
// See-through when the round may be 3D, underneath it: opaque is cheaper when it is drawn flat.
const screenContext = canvas.getContext('2d', { alpha: typeof THREE !== 'undefined' });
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
    ctx.font = `800 ${size}px ${FONT}`; measured.set(key, ctx.measureText(value).width);
  }
  return measured.get(key);
}
function text(value, x, y, size, color = '#fff', align = 'center', outline = INK) {
  const margin = size / 5 + 3, width = textWidth(value, size), left = align === 'left' ? 0 : align === 'right' ? -width : -width / 2;
  stamp(`text ${value} ${size} ${color} ${align} ${outline}`, [left - margin, -size * .75 - margin, width + margin * 2, size * 1.5 + margin * 2], () => {
    ART.words(ctx, value, 0, 0, size, color, align, outline);
  }, x, y);
}
function shape(color, points) {
  ctx.fillStyle = color; ctx.beginPath();
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath(); ctx.fill();
}
function oval(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
function curve(points, color, width) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.beginPath();
  ctx.moveTo(points[0], points[1]); ctx.quadraticCurveTo(points[2], points[3], points[4], points[5]); ctx.stroke();
}
const viewLeft = () => -camera.x / camera.scale - 1, viewWide = () => camera.width / camera.scale + 2;
const viewTop = () => -camera.y / camera.scale - 1, viewBottom = () => (camera.height - camera.y) / camera.scale + 1;
function coverScreen(color, from = viewTop(), to = viewBottom()) { ctx.fillStyle = color; ctx.fillRect(viewLeft(), from, viewWide(), to - from); }

const TILT_STEP = .04;
// The upright box around a box that is turned about (0, 0).
function turnedBox([left, top, width, height], angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle), xs = [], ys = [];
  for (const x of [left, left + width]) for (const y of [top, top + height]) { xs.push(x * cos - y * sin); ys.push(x * sin + y * cos); }
  const x = Math.floor(Math.min(...xs)), y = Math.floor(Math.min(...ys));
  return [x, y, Math.ceil(Math.max(...xs)) - x, Math.ceil(Math.max(...ys)) - y];
}
// Each angle is its own picture.
function stampTurned(name, box, angle, paint, x, y) {
  const turn = Math.round(angle / TILT_STEP);
  stamp(`${name} ${turn}`, turnedBox(box, turn * TILT_STEP), () => { ctx.rotate(turn * TILT_STEP); paint(); }, x, y);
}
// A flat dish is drawn flatter than in drawings.js, so that the one above, which the rules put at its height, stands on it.
const FLATTEN = { kerupuk: .62, sate: .72, escampur: .9, pete: .7 };
function paintDishShape(kind) { ctx.scale(1, FLATTEN[kind] || 1); ART.dishes[kind](ctx); }
const stampDish = (kind, x, y, tilt = 0) => stampTurned(kind, ART.DISH_BOX, tilt, () => paintDishShape(kind), x, y);
