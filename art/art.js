'use strict';
// Piring Kondangan art. All of it is canvas code: no image files, sharp on every phone, a few KB.
// Each painter draws around its own (0, 0) on the context it is given, in view units (the screen is 360 x 740).
// BOX = [left, top, width, height] around (0, 0), ready for a sprite cache.
// Dishes stand on (0, 0): the middle of their bottom edge.
const ART = (() => {
  const INK = '#2A1020', LINE = 2.4;
  const FONT = '"Lilita One", "Trebuchet MS", "Segoe UI", sans-serif';

  function paint(c, shape, fill, stroke = INK, width = LINE) {
    if (fill) { c.fillStyle = fill; c.fill(shape); }
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(shape); }
  }
  const path = (c, d, fill, stroke, width) => paint(c, new Path2D(d), fill, stroke, width);
  const line = (c, d, color, width) => paint(c, new Path2D(d), null, color, width);
  function oval(c, x, y, rx, ry, fill, stroke = null, width = LINE, turn = 0) {
    const p = new Path2D(); p.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2); paint(c, p, fill, stroke, width);
  }
  const dot = (c, x, y, r, fill, stroke, width) => oval(c, x, y, r, r, fill, stroke, width);
  function words(c, value, x, y, size, color = '#fff', align = 'center', outline = INK) {
    c.font = `${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
    if (outline) { c.lineWidth = Math.max(4, size / 4); c.strokeStyle = outline; c.strokeText(value, x, y); }
    c.fillStyle = color; c.fillText(value, x, y);
  }

  // ----- dishes -----
  const DISH_BOX = [-58, -52, 116, 68];
  const dishes = {
    kerupuk(c) { // two puffed crackers leaning on each other, full of bubbles
      for (const [cx, cy, rx, ry, turn, fill] of [[14, -14, 26, 12, .22, '#F9C98A'], [-10, -11, 31, 12, -.14, '#FFE3B0']]) {
        const n = 11, at = (i, k) => {
          const a = i / n * 6.2832, x = Math.cos(a) * rx * k, y = Math.sin(a) * ry * k;
          return [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn)];
        };
        const p = new Path2D(); p.moveTo(...at(0, .9));
        for (let i = 0; i < n; i++) p.quadraticCurveTo(...at(i + .5, 1.22), ...at(i + 1, .9));
        paint(c, p, fill);
        for (const [dx, dy, r] of [[-.55, -.1, 3.6], [-.15, -.45, 2.6], [.05, .2, 4.2], [.5, -.25, 3], [.55, .4, 2], [-.35, .5, 2.4]]) {
          dot(c, cx + dx * rx, cy + dy * ry, r, '#FFF4DA', '#D08F3C', 1.5);
        }
      }
    },
    nasi(c) {
      path(c, 'M-39 0Q-39 -17 -30 -23Q-27 -26 -23 -26H23Q27 -26 30 -23Q39 -17 39 0Z', '#FFFDF5');
      for (const [x, y, t] of [[-28, -8, .5], [-17, -16, -.4], [-7, -7, .2], [6, -15, .6], [17, -8, -.5], [27, -14, .3], [0, -20, -.2]]) oval(c, x, y, 3.8, 1.7, '#D5C7AA', null, 0, t);
      for (const [x, y] of [[-12, -26], [-5, -28], [2, -26], [9, -28], [15, -26]]) oval(c, x, y, 3.6, 2.4, '#B8691F', INK, 1.2);
    },
    sate(c) { // the meat sits on the floor line: no gap under the stick
      for (const [dy, from] of [[-8, -30], [0, -37]]) {
        path(c, `M-52 ${-7 + dy}L48 ${-9.5 + dy}L55 ${-7 + dy}L48 ${-4.5 + dy}L-52 ${-4 + dy}Z`, '#F0CC86', INK, 1.8);
        for (let i = 0; i < 4; i++) {
          const x = from + i * 18.5, p = new Path2D(); p.roundRect(x, -13 + dy, 17, 13, 5);
          paint(c, p, dy ? '#8E3C1A' : '#B4531F', INK, 2);
          line(c, `M${x + 5} ${-11 + dy}l-2 8M${x + 12} ${-11 + dy}l-2 8`, '#5A200C', 2);
          line(c, `M${x + 4} ${-10.5 + dy}h7`, '#F49A45', 2);
        }
      }
    },
    bakso(c) {
      for (const [x, y] of [[-17, -17], [17, -16], [0, -19]]) { dot(c, x, y, 10.5, '#B89C89', INK); oval(c, x - 3.5, y - 4, 3.5, 2.5, '#E8D8C9'); }
      path(c, 'M9 -27q9 -8 15 -3q-7 8 -15 3Z', '#4DAA47', INK, 1.6);
      path(c, 'M-33 -15H33Q30 -1 15 0H-15Q-30 -1 -33 -15Z', '#FFFFFF');
      line(c, 'M-27 -8Q0 -4 27 -8', '#E0362F', 4);
    },
    rendang(c) {
      path(c, 'M-36 -5Q-38 -18 -24 -20Q-12 -22 -8 -10Q-10 1 -22 0Q-34 1 -36 -5Z', '#5E2A12');
      path(c, 'M8 -9Q12 -23 26 -20Q38 -18 36 -6Q33 1 20 0Q8 1 8 -9Z', '#642D14');
      path(c, 'M-17 -7Q-18 -24 0 -23Q19 -25 18 -9Q17 1 2 0Q-15 1 -17 -7Z', '#7A3A1B');
      for (const d of ['M-30 -12q6 -5 13 -3', 'M-8 -15q8 -5 17 -2', 'M17 -13q7 -3 13 1']) line(c, d, '#C4763A', 3);
      path(c, 'M4 -21Q14 -33 25 -28Q17 -18 4 -21Z', '#3F9A3C', INK, 1.6);
      line(c, 'M-20 -21q7 -9 16 -3', INK, 6.5); line(c, 'M-20 -21q7 -9 16 -3', '#EE3B2E', 3.6);
    },
    zuppa(c) {
      path(c, 'M22 -15q11 -1 9 6q-2 6 -11 4', null, INK, 6); line(c, 'M22 -15q11 -1 9 6q-2 6 -11 4', '#FFFFFF', 2.4);
      path(c, 'M-23 -18H23L18 0H-18Z', '#FFFFFF');
      line(c, 'M-19 -7H19', '#4F86D9', 4);
      path(c, 'M-29 -18C-33 -34 -16 -41 0 -41C16 -41 33 -34 29 -18Q20 -14 10 -17Q0 -13 -10 -17Q-20 -14 -29 -18Z', '#EDA63C');
      line(c, 'M-19 -28Q-8 -37 6 -35', '#FFDB8A', 4.5);
      for (const d of ['M-10 -23q6 -4 11 0', 'M8 -28q7 -2 11 3', 'M-23 -22q3 -3 7 -2']) line(c, d, '#B9691D', 2.2);
    },
    // Meat (the heavy side) points to +x; mirror with c.scale(flip, 1).
    ayam(c) {
      line(c, 'M-4 -7L-27 -9', INK, 11); line(c, 'M-4 -7L-27 -9', '#FFF2D8', 6.5);
      dot(c, -29, -13, 5, '#FFF2D8', INK, 2); dot(c, -29, -5, 5, '#FFF2D8', INK, 2);
      path(c, 'M-10 -8C-6 -22 20 -29 32 -18C42 -7 33 2 16 1C0 0 -8 -1 -10 -8Z', '#DD861F');
      line(c, 'M4 -18Q18 -24 28 -16', '#FFC45E', 4);
      for (const [x, y] of [[4, -8], [14, -12], [25, -7], [13, -4]]) dot(c, x, y, 2, '#9C5210');
    },
    puding(c) {
      path(c, 'M-31 0C-30 -13 -21 -24 0 -24C21 -24 30 -13 31 0Z', '#74BD52');
      path(c, 'M-23 -17C-16 -29 16 -29 23 -17Q22 -10 16 -15Q13 -5 8 -16Q2 -18 -2 -11Q-7 -5 -10 -16Q-17 -11 -23 -17Z', '#FFF3D3', INK, 1.8);
      dot(c, 1, -28, 5.5, '#E5302F', INK, 2); dot(c, -1, -30, 1.6, '#FFC9C4');
    },
  };

  // ----- trays -----
  const TRAY_BOX = [-66, -14, 132, 32];
  function tray(c) { oval(c, 0, 5, 52, 7, '#8FA2BF', INK); oval(c, 0, 2, 51, 6, '#EEF3FA', INK, 1.6); }
  const GOLD_BOX = [-78, -34, 156, 60];
  function goldTray(c) {
    const glow = c.createRadialGradient(0, -8, 6, 0, -8, 70);
    glow.addColorStop(0, 'rgba(255,255,255,.95)'); glow.addColorStop(.5, 'rgba(255,224,77,.6)'); glow.addColorStop(1, 'rgba(255,224,77,0)');
    oval(c, 0, -6, 70, 27, glow);
    for (const x of [-60, 60]) oval(c, x, 3, 8, 5, null, INK, 6), oval(c, x, 3, 8, 5, null, '#F2B230', 3);
    oval(c, 0, 6, 58, 10, '#B97A12', INK); oval(c, 0, 2, 57, 9, '#FFC93C', INK); oval(c, 0, 1, 44, 5, '#FFE588');
    for (const [x, y, r] of [[-60, -18, 8], [58, -23, 10], [44, 16, 6]]) {
      path(c, `M${x} ${y - r}Q${x + 1} ${y - 1} ${x + r} ${y}Q${x + 1} ${y + 1} ${x} ${y + r}Q${x - 1} ${y + 1} ${x - r} ${y}Q${x - 1} ${y - 1} ${x} ${y - r}Z`, '#FFFFFF', INK, 1.6);
    }
  }

  // ----- the plate in the player's hand: dishes stand on (0, 0) -----
  const PLATE_BOX = [-84, -12, 168, 62];
  function plate(c) {
    path(c, 'M-24 12Q-30 26 -16 34L-18 50H22L18 34Q32 26 26 12Z', '#D9925F');
    oval(c, 0, 6, 76, 13, '#C9D2E6', INK); oval(c, 0, 2, 76, 12, '#FFFFFF', INK);
    oval(c, 0, 2, 62, 8, null, '#4F86D9', 2.5);
    for (const x of [-30, -16]) oval(c, x, 17, 7, 5, '#D9925F', INK);
  }

  // ----- cameraman: looks to -x (stands at the right edge); mirror with c.scale(-1, 1) -----
  // warn: 0..1 = how much of the warning has passed (the ring); 1 = the beam is on.
  const CAMERA_BOX = [-52, -64, 112, 164];
  function cameraman(c, { warn = 0, lit = false } = {}) {
    path(c, 'M2 96V44Q4 20 30 20Q60 22 60 60V96Z', '#2F4C8F');
    for (const [x, y] of [[18, 44], [38, 62], [20, 78], [46, 36], [46, 84]]) dot(c, x, y, 4, '#F2C14E');
    dot(c, 28, 0, 22, '#D9925F', INK);
    path(c, 'M10 -12Q18 -30 40 -22Q56 -12 49 14Q42 4 44 -4Q28 -4 24 -12Q18 -8 10 -12Z', '#1E1A2B');
    line(c, 'M32 0q5 -4 9 0', INK, 2.4);
    const body = new Path2D(); body.roundRect(-30, -14, 48, 34, 7); paint(c, body, '#343A52');
    path(c, 'M-30 -8L-46 -13V19L-30 14Z', '#4C536E');
    oval(c, -45, 3, 4.5, 14, '#9ADBFF', INK, 2);
    path(c, 'M-18 20q-4 16 14 18q16 0 14 -12l-6 -6Z', '#D9925F');
    // the lamp and its countdown ring
    const x = -8, y = -36;
    line(c, `M${x} ${y + 14}V-14`, INK, 7);
    dot(c, x, y, 22, '#FFFFFF', INK, 2.4);
    const arc = new Path2D(); arc.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, warn));
    c.lineCap = 'butt'; c.lineWidth = 9; c.strokeStyle = warn > .8 ? '#E5202E' : '#FF9F1C'; c.stroke(arc);
    dot(c, x, y, 10, lit ? '#FF2E3E' : '#7A1F2A', INK, 2); if (lit) dot(c, x - 3, y - 3, 3, '#FFD6D6');
  }

  // ----- the guest's face (hud): hungry | calm | shock -----
  const FACE_BOX = [-52, -52, 104, 104];
  function face(c, mood = 'hungry') {
    dot(c, 0, 0, 46, { hungry: '#FFE09A', calm: '#A8E6C5', shock: '#FF9D9D' }[mood], INK, 5);
    c.save(); const clip = new Path2D(); clip.arc(0, 0, 43.5, 0, 6.2832); c.clip(clip);
    path(c, 'M-36 46Q-34 24 -12 23H12Q34 24 36 46Z', '#23407A');
    oval(c, -27, 4, 6, 8, '#C98050', INK); oval(c, 27, 4, 6, 8, '#C98050', INK);
    path(c, 'M-26 -6Q-26 -30 0 -30Q26 -30 26 -6V6Q28 30 0 31Q-28 30 -26 6Z', '#D9925F');
    path(c, 'M-27 -4Q-34 -30 -16 -32Q-14 -42 -2 -37Q8 -46 17 -36Q30 -34 28 -20Q34 -12 28 -2L23 -6Q24 -18 16 -22Q6 -14 -4 -21Q-12 -12 -22 -16Q-24 -10 -23 -2Z', '#1E1A2B');
    if (mood === 'calm') {
      for (const x of [-11, 11]) line(c, `M${x - 7} 3q7 -9 14 0`, INK, 3.2);
      line(c, 'M-12 13Q0 26 12 13', INK, 3.4);
      oval(c, -18, 12, 5, 3.5, '#F0705A'); oval(c, 18, 12, 5, 3.5, '#F0705A');
    } else if (mood === 'shock') {
      for (const x of [-11, 11]) { dot(c, x, 0, 9, '#FFFFFF', INK); dot(c, x, 0, 2.6, INK); }
      oval(c, 0, 19, 7, 9, INK);
    } else {
      for (const x of [-11, 11]) { dot(c, x, 0, 8, '#FFFFFF', INK); dot(c, x + 2, -1, 3.6, INK); }
      path(c, 'M-12 12Q0 32 12 12Z', '#FFFFFF', INK, 2.4);
      oval(c, 4, 20, 5, 6, '#FF6F7D', INK, 1.8);
    }
    c.restore();
    if (mood !== 'calm') path(c, 'M34 -34q10 14 0 18q-10 -4 0 -18Z', '#8FD8FF', INK, 2);
  }

  // ----- the party: wall with curtains, janur and jasmine garlands -----
  function wall(c) {
    const spot = c.createRadialGradient(180, 350, 30, 180, 350, 460);
    spot.addColorStop(0, '#FFF7DA'); spot.addColorStop(.55, '#FBDFA6'); spot.addColorStop(1, '#EE9F62');
    c.fillStyle = spot; c.fillRect(0, 0, 360, 740);
    for (const side of [0, 1]) {
      c.save(); if (side) { c.translate(360, 0); c.scale(-1, 1); }
      path(c, 'M-4 -4H34Q30 120 12 250Q24 420 14 640H-4Z', '#B5214A', INK, 3);
      line(c, 'M12 30Q14 130 4 220M6 290Q14 420 6 560', '#8C1535', 5);
      path(c, 'M-4 244Q10 236 18 250Q10 266 -4 258Z', '#FFC93C', INK, 2);
      c.restore();
    }
    for (const [from, to] of [[26, 180], [180, 334]]) { // jasmine garlands
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = from + (to - from) * t, y = 82 + Math.sin(t * Math.PI) * 24;
        dot(c, x, y, 5.2, '#FFFFFF', INK, 1.4); dot(c, x, y, 1.5, '#E9D7A0');
      }
    }
    for (const x of [28, 180, 332]) {
      for (let i = 0; i < 5; i++) dot(c, x + 8 * Math.cos(i * 1.2566), 82 + 8 * Math.sin(i * 1.2566), 7, x === 180 ? '#FF9FBB' : '#FFFFFF', INK, 1.8);
      dot(c, x, 82, 5.5, '#FFC93C', INK, 1.6);
    }
  }

  // ----- the buffet table, from y down -----
  function table(c, y, slide = 0) {
    c.fillStyle = '#A31C3E'; c.fillRect(0, y, 360, 800 - y);
    c.globalAlpha = .35;
    for (let row = 0; row < 3; row++) for (let i = -1; i < 9; i++) {
      const x = i * 46 + (row % 2) * 23 - slide % 46, top = y + 52 + row * 40;
      for (const turn of [.785, -.785]) oval(c, x, top, 5, 15, null, '#F2C14E', 2, turn);
    }
    c.globalAlpha = 1;
    for (let i = -1; i < 9; i++) path(c, `M${i * 48 - slide % 48} ${y + 10}q24 36 48 0Z`, '#FFF7EA', INK, 2);
    c.fillStyle = '#FFF7EA'; c.fillRect(0, y, 360, 13);
    line(c, `M-4 ${y}H364`, INK, 3); line(c, `M-4 ${y + 9}H364`, '#E2A82C', 3);
  }

  function heart(c, full = true) {
    path(c, 'M0 12C-24 -4 -11 -20 0 -8C11 -20 24 -4 0 12Z', full ? '#FF4D5E' : '#C9A9B4', INK, 2.6);
    if (full) oval(c, -6, -6, 3, 2.2, '#FFC4CB');
  }

  return { INK, FONT, words, dishes, DISH_BOX, tray, TRAY_BOX, goldTray, GOLD_BOX, plate, PLATE_BOX,
    cameraman, CAMERA_BOX, face, FACE_BOX, wall, table, heart };
})();
