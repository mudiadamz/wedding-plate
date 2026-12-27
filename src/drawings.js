'use strict';
// What everything looks like. All of it is canvas code: no image files, sharp on every phone, a few KB.
// Each painter draws around its own (0, 0) on the context it is given, in view units (the screen is 360 x 740).
// BOX = [left, top, width, height] around (0, 0), ready for a sprite cache.
// Dishes stand on (0, 0): the middle of their bottom edge.
const ART = (() => {
  const INK = '#2A1020', LINE = 2.4;
  const FONT = '"Lilita One", "Trebuchet MS", "Segoe UI", Roboto, sans-serif';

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
    c.font = `bold ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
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
  // aimed: the thumb is down and this is the dish it takes.
  function tray(c, aimed = false) { oval(c, 0, 5, 52, 7, aimed ? '#E2A82C' : '#8FA2BF', INK); oval(c, 0, 2, 51, 6, aimed ? '#FFE14D' : '#EEF3FA', INK, 1.6); }
  const GOLD_BOX = [-78, -34, 156, 60];
  function goldTray(c, aimed = false) {
    const glow = c.createRadialGradient(0, -8, 6, 0, -8, 70);
    glow.addColorStop(0, 'rgba(255,255,255,.95)'); glow.addColorStop(.5, 'rgba(255,224,77,.6)'); glow.addColorStop(1, 'rgba(255,224,77,0)');
    oval(c, 0, -6, 70, 27, glow);
    for (const x of [-60, 60]) oval(c, x, 3, 8, 5, null, INK, 6), oval(c, x, 3, 8, 5, null, '#F2B230', 3);
    oval(c, 0, 6, 58, 10, '#B97A12', INK); oval(c, 0, 2, 57, 9, aimed ? '#FFF6C9' : '#FFC93C', INK); oval(c, 0, 1, 44, 5, aimed ? '#FFFFFF' : '#FFE588');
  }
  const SPARKLE_BOX = [-13, -13, 26, 26];
  const sparkle = (c, r) => path(c, `M0 ${-r}Q1 -1 ${r} 0Q1 1 0 ${r}Q-1 1 ${-r} 0Q-1 -1 0 ${-r}Z`, '#FFFFFF', INK, 1.6);

  // ----- the plate in the player's hand: dishes stand on (0, 0) -----
  // The plate tilts and the fingers with it; the arm under it stays upright and goes on down, out of the picture.
  function arm(c, down) {
    path(c, `M-24 12Q-30 26 -16 34L-18 ${down}H22L18 34Q32 26 26 12Z`, '#D9925F');
    path(c, `M-25 62H29L36 ${down}H-32Z`, '#23407A');
  }
  const PLATE_BOX = [-80, -13, 160, 37];
  function plate(c) {
    oval(c, 0, 6, 76, 13, '#C9D2E6', INK); oval(c, 0, 2, 76, 12, '#FFFFFF', INK);
    oval(c, 0, 2, 62, 8, null, '#4F86D9', 2.5);
  }
  function fingers(c) { for (const x of [-30, -16]) oval(c, x, 17, 7, 5, '#D9925F', INK); }

  // ----- cameraman: looks to -x (stands at the right edge); mirror with c.scale(-1, 1) -----
  const CAMERA_BOX = [-52, -30, 116, 130];
  function cameraman(c) {
    path(c, 'M2 84V44Q4 20 30 20Q60 22 60 60V84Q60 96 48 96H14Q2 96 2 84Z', '#2F4C8F');
    for (const [x, y] of [[18, 44], [38, 62], [20, 78], [46, 36], [46, 82]]) dot(c, x, y, 4, '#F2C14E');
    dot(c, 28, 0, 22, '#D9925F', INK);
    path(c, 'M10 -12Q18 -30 40 -22Q56 -12 49 14Q42 4 44 -4Q28 -4 24 -12Q18 -8 10 -12Z', '#1E1A2B');
    line(c, 'M32 0q5 -4 9 0', INK, 2.4);
    const body = new Path2D(); body.roundRect(-30, -14, 48, 34, 7); paint(c, body, '#343A52');
    path(c, 'M-30 -8L-46 -13V19L-30 14Z', '#4C536E');
    oval(c, -45, 3, 4.5, 14, '#9ADBFF', INK, 2);
    path(c, 'M-18 20q-4 16 14 18q16 0 14 -12l-6 -6Z', '#D9925F');
  }
  // The lamp on the camera and its countdown ring, around their own (0, 0): that is LAMP on the cameraman, and is not
  // mirrored with him, so the ring always fills clockwise. warn: 0..1 = how much of the warning has passed; 1 = the beam is on.
  const LAMP = { x: -8, y: -36 }, LAMP_BOX = [-25, -25, 50, 52];
  function lamp(c, { warn = 0, urgent = false, lit = false } = {}) {
    const x = 0, y = 0;
    line(c, 'M0 14V22', INK, 7);
    dot(c, x, y, 22, '#FFFFFF', INK, 2.4);
    const arc = new Path2D(); arc.arc(x, y, 16, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, warn));
    c.lineCap = 'butt'; c.lineWidth = 9; c.strokeStyle = urgent ? '#E5202E' : '#FF9F1C'; c.stroke(arc);
    dot(c, x, y, 10, lit ? '#FF2E3E' : '#7A1F2A', INK, 2); if (lit) dot(c, x - 3, y - 3, 3, '#FFD6D6');
  }

  // ----- the guest's face (hud): hungry | calm | shock, for each look the player can choose -----
  // Young and round: a big head, big shining eyes low on the face, blush. Dressed for a kondangan: a batik shirt, or a kebaya.
  const FACE_BOX = [-52, -52, 104, 104];
  const LOOKS = ['cowok', 'cewek', 'hijab'];
  const MOOD_COLOR = { hungry: '#FFE09A', calm: '#A8E6C5', shock: '#FF9D9D' };
  const SKIN = '#F1C29A', SKIN_SHADE = '#DE9F76', BLUSH = 'rgba(255, 120, 140, .55)';
  function batik(c) { // the shirt under the cowok, with little kawung flowers
    path(c, 'M-42 50Q-40 27 -14 25H14Q40 27 42 50Z', '#8C4A2C');
    for (const [x, y] of [[-26, 38], [-12, 44], [12, 44], [26, 38], [-30, 48], [30, 48]]) {
      for (let i = 0; i < 4; i++) oval(c, x + 2.6 * Math.cos(i * 1.5708), y + 2.6 * Math.sin(i * 1.5708), 2.2, 1.4, '#F2BE45', null, 0, i * 1.5708);
    }
    path(c, 'M-12 25L0 37L12 25L7 24L0 30L-7 24Z', '#F7E7C8', INK, 2); // the collar
  }
  function kebaya(c, color) { // a kebaya with a lace edge and a brooch
    path(c, 'M-42 50Q-40 27 -14 25H14Q40 27 42 50Z', color);
    for (let x = -11; x <= 11; x += 5.5) dot(c, x, 28 + Math.abs(x) * .5, 2.6, '#FFFFFF', INK, 1.2);
    path(c, 'M-12 26L0 42L12 26', null, INK, 2);
    dot(c, 0, 41, 3.6, '#F2BE45', INK, 1.6);
  }
  function eyes(c, mood, y) {
    if (mood === 'calm') { for (const x of [-11, 11]) line(c, `M${x - 6.5} ${y + 1}q6.5 -8 13 0`, INK, 3.4); return; }
    if (mood === 'shock') {
      for (const x of [-11, 11]) { oval(c, x, y, 7.5, 8.5, '#FFFFFF', INK, 2.2); dot(c, x, y + 1, 2.4, INK); }
      return;
    }
    for (const x of [-11, 11]) { // hungry: big, dark, and shining at the food
      oval(c, x, y, 6.8, 8.2, '#3A1E2E', INK, 1.6);
      oval(c, x, y + 3.5, 5, 3.6, '#7B4A5E');
      dot(c, x - 2.3, y - 3, 2.8, '#FFFFFF'); dot(c, x + 2.6, y + 3, 1.3, '#FFFFFF');
    }
  }
  function mouth(c, mood) {
    if (mood === 'calm') { path(c, 'M-8 15Q0 24 8 15Q0 18.5 -8 15Z', '#FFFFFF', INK, 2.4); return; }
    if (mood === 'shock') { oval(c, 0, 20, 4.2, 5.4, '#7A2235', INK, 2); return; }
    path(c, 'M-8 14Q0 28 8 14Z', '#7A2235', INK, 2.2);
    oval(c, 1.5, 20.5, 4, 3.2, '#FF7A8C');
    path(c, 'M9 19q4 5 1 9q-4 -1 -1 -9Z', '#9BDCFF', INK, 1.4); // drool
  }
  function features(c, mood, y = 4) {
    oval(c, -17, 13, 5.5, 3.4, BLUSH); oval(c, 17, 13, 5.5, 3.4, BLUSH);
    eyes(c, mood, y);
    line(c, 'M-1 10.5q1 1.6 2 0', SKIN_SHADE, 2);
    mouth(c, mood);
  }
  function face(c, mood = 'hungry', look = 'cowok') {
    dot(c, 0, 0, 46, MOOD_COLOR[mood] || MOOD_COLOR.hungry, INK, 5);
    c.save(); const clip = new Path2D(); clip.arc(0, 0, 43.5, 0, 6.2832); c.clip(clip);
    if (look === 'hijab') {
      const cloth = '#E9A3B4', fold = '#D98399', inner = '#F8D9E0';
      path(c, 'M-36 52Q-40 2 -31 -18Q-22 -39 0 -39Q22 -39 31 -18Q40 2 36 52Z', cloth, INK, 2.4);
      path(c, 'M-13 22H13V32H-13Z', SKIN_SHADE);
      oval(c, 0, 5, 24.5, 23, SKIN, INK, 2.4);
      path(c, 'M-25 2Q-26 -26 0 -27Q26 -26 25 2Q20 -15 0 -16Q-20 -15 -25 2Z', inner, INK, 2);
      path(c, 'M-26 12Q-22 31 0 32Q22 31 26 12L38 52H-38Z', cloth, INK, 2.4);
      line(c, 'M-22 36Q-10 43 2 41M7 39Q19 35 27 26', fold, 2.6);
      dot(c, 17, 33, 3.8, '#FFFFFF', INK, 1.6); dot(c, 17, 33, 1.5, '#F2BE45');
      features(c, mood, 6);
    } else if (look === 'cewek') {
      const hair = '#3B2230', shine = '#6E4458';
      path(c, 'M-31 -2Q-35 -36 0 -36Q35 -36 31 -2L35 52H-35Z', hair, INK, 2.4);
      kebaya(c, '#F6A6B9');
      path(c, 'M-7 18H7V28H-7Z', SKIN_SHADE);
      oval(c, 0, 3, 25, 24.5, SKIN, INK, 2.4);
      path(c, 'M-27 4Q-30 -29 0 -30Q30 -29 27 4Q24 -9 17 -13Q13 -6 5 -10Q-1 -4 -8 -11Q-14 -5 -20 -9Q-24 -4 -27 4Z', hair, INK, 2.2);
      line(c, 'M-26 2Q-29 16 -24 26M26 2Q29 16 24 26', hair, 5);
      line(c, 'M-12 -25Q0 -30 12 -25', shine, 2.6);
      for (let i = 0; i < 5; i++) dot(c, 21 + 5 * Math.cos(i * 1.2566 - 1.5708), -22 + 5 * Math.sin(i * 1.2566 - 1.5708), 3.6, '#FFFFFF', INK, 1.2);
      dot(c, 21, -22, 2.2, '#F2BE45');
      features(c, mood, 5);
    } else {
      const hair = '#2C2030', shine = '#5B4660';
      batik(c);
      path(c, 'M-7 18H7V27H-7Z', SKIN_SHADE);
      oval(c, -25, 6, 5, 7, SKIN, INK, 2); oval(c, 25, 6, 5, 7, SKIN, INK, 2);
      oval(c, 0, 3, 24, 24.5, SKIN, INK, 2.4);
      path(c, 'M-26 6Q-31 -24 -6 -32Q16 -37 27 -20Q31 -10 26 6Q24 -4 20 -10Q14 -2 4 -6Q8 -10 6 -15Q-2 -4 -12 -7Q-8 -11 -8 -14Q-16 -6 -22 -4Q-23 0 -22 4Z', hair, INK, 2.2);
      line(c, 'M-14 -25Q-4 -31 8 -28', shine, 2.6);
      features(c, mood, 5);
    }
    c.restore();
    if (mood === 'shock') path(c, 'M34 -34q10 14 0 18q-10 -4 0 -18Z', '#8FD8FF', INK, 2);
    if (mood === 'calm') for (const [x, y, r] of [[-34, -30, 6], [36, -22, 4]]) path(c, `M${x} ${y - r}L${x + r * .3} ${y - r * .3}L${x + r} ${y}L${x + r * .3} ${y + r * .3}L${x} ${y + r}L${x - r * .3} ${y + r * .3}L${x - r} ${y}L${x - r * .3} ${y - r * .3}Z`, '#FFF3A8', INK, 1.4);
  }

  // ----- the party: wall with curtains, janur and jasmine garlands -----
  // Fills any screen: the curtains hang at its sides, the garlands go on from the middle outwards.
  function wall(c, left, top, width, height) {
    const right = left + width, bottom = top + height;
    const spot = c.createRadialGradient(180, 350, 30, 180, 350, Math.max(460, height * .62));
    spot.addColorStop(0, '#FFF7DA'); spot.addColorStop(.55, '#FBDFA6'); spot.addColorStop(1, '#EE9F62');
    c.fillStyle = spot; c.fillRect(left, top, width, height);
    for (const side of [0, 1]) {
      c.save(); c.translate(side ? right : left, 0); if (side) c.scale(-1, 1);
      path(c, `M-4 ${top - 4}H34L34 -4Q30 120 12 250Q24 420 14 640V${bottom + 4}H-4Z`, '#B5214A', INK, 3);
      line(c, `M12 ${top}V30Q14 130 4 220M6 290Q14 420 6 560V${bottom}`, '#8C1535', 5);
      path(c, 'M-4 244Q10 236 18 250Q10 266 -4 258Z', '#FFC93C', INK, 2);
      c.restore();
    }
    const SPAN = 152, first = Math.floor((left - 180) / SPAN), last = Math.ceil((right - 180) / SPAN);
    for (let n = first; n < last; n++) { // jasmine garlands
      for (let i = 0; i <= 14; i++) {
        const t = i / 14, x = 180 + (n + t) * SPAN, y = GARLAND_Y + Math.sin(t * Math.PI) * 24;
        dot(c, x, y, 5.2, '#FFFFFF', INK, 1.4); dot(c, x, y, 1.5, '#E9D7A0');
      }
    }
    for (let n = first; n <= last; n++) {
      const x = 180 + n * SPAN;
      for (let i = 0; i < 5; i++) dot(c, x + 8 * Math.cos(i * 1.2566), GARLAND_Y + 8 * Math.sin(i * 1.2566), 7, n % 2 ? '#FFFFFF' : '#FF9FBB', INK, 1.8);
      dot(c, x, GARLAND_Y, 5.5, '#FFC93C', INK, 1.6);
    }
  }
  const GARLAND_Y = 92; // free of the score above it

  // ----- the bridal couple on their pelaminan, behind the buffet: softer lines than the food, which must stand out -----
  // bride and groom are drawn around the middle of their face and sit; their clothes go on down to y = 200.
  const SOFT_INK = '#6B3340', GOLD = '#F2BE45', JASMINE = '#FFFDF2';
  function flower(c, x, y, r, color) {
    for (let i = 0; i < 5; i++) dot(c, x + r * Math.cos(i * 1.2566 - .3), y + r * Math.sin(i * 1.2566 - .3), r * .8, color, SOFT_INK, 1.1);
    dot(c, x, y, r * .6, GOLD);
  }
  function jasmine(c, points) { for (const [x, y] of points) dot(c, x, y, 3.3, JASMINE, SOFT_INK, 1); }
  function happyFace(c, blush) {
    for (const x of [-9, 9]) { line(c, `M${x - 5} 2q5 -6 10 0`, SOFT_INK, 2.4); oval(c, x * 1.5, 9, 4, 2.6, blush); }
  }
  function bride(c) { // white kebaya, golden siger, strings of jasmine, a bouquet
    path(c, 'M-34 96Q-36 40 -18 30H18Q36 40 34 96L40 200H-40Z', '#FFF6EA', SOFT_INK, 2);
    path(c, 'M-36 118Q0 104 36 118L40 200H-40Z', '#C98A3B', SOFT_INK, 2);
    for (const [x, y] of [[-22, 136], [0, 132], [22, 136], [-12, 156], [12, 156], [-24, 178], [0, 178], [24, 178]]) dot(c, x, y, 3.4, '#F6D99A');
    path(c, 'M-9 18H9V30Q0 42 -9 30Z', '#EDB27F', SOFT_INK, 1.6);
    line(c, 'M-12 33Q0 50 12 33', GOLD, 3.4);
    dot(c, 0, -4, 25, '#2B1A26', SOFT_INK, 2);
    path(c, 'M-20 -4Q-20 -20 0 -20Q20 -20 20 -4V4Q19 23 0 24Q-19 23 -20 4Z', '#F2BC8B', SOFT_INK, 1.8);
    path(c, 'M-21 -4Q-19 -19 0 -13Q19 -19 21 -4Q24 -24 0 -24Q-24 -24 -21 -4Z', '#2B1A26');
    happyFace(c, '#F08A7A');
    path(c, 'M-7 11Q0 14 7 11Q4 19 0 19Q-4 19 -7 11Z', '#D92F45');
    path(c, 'M-25 -13Q-33 -29 -25 -37Q-19 -33 -15 -31Q-13 -43 -7 -44Q-3 -41 0 -53Q3 -41 7 -44Q13 -43 15 -31Q19 -33 25 -37Q33 -29 25 -13Q0 -27 -25 -13Z', GOLD, SOFT_INK, 2);
    for (const [x, y, r] of [[0, -31, 3.6], [-12, -27, 2.6], [12, -27, 2.6], [-22, -24, 2.2], [22, -24, 2.2]]) dot(c, x, y, r, '#E8455F', '#FFF3C4', 1.2);
    for (const side of [-1, 1]) {
      jasmine(c, [0, 1, 2, 3, 4, 5, 6, 7].map(i => [side * (25 + Math.sin(i * .5) * 1.5), -4 + i * 6.4]));
      dot(c, side * 21, 9, 2.6, GOLD, SOFT_INK, 1);
    }
    line(c, 'M-30 62Q-26 86 -5 80M30 62Q26 86 5 80', SOFT_INK, 2);
    for (const [x, y, color] of [[-12, 72, '#FF9FBB'], [12, 72, '#FF9FBB'], [0, 80, '#FFFFFF'], [0, 66, '#E8455F']]) flower(c, x, y, 5.5, color);
  }
  function groom(c) { // white beskap with gold, a bendo on his head, a jasmine necklace
    path(c, 'M-37 96Q-39 40 -20 30H20Q39 40 37 96L38 200H-38Z', '#FFF6EA', SOFT_INK, 2);
    path(c, 'M-38 114Q0 104 38 114L39 200H-39Z', '#C98A3B', SOFT_INK, 2);
    for (const [x, y] of [[-22, 134], [0, 130], [22, 134], [-12, 156], [12, 156], [-24, 178], [0, 178], [24, 178]]) dot(c, x, y, 3.4, '#F6D99A');
    path(c, 'M-10 17H10V32H-10Z', '#D9925F', SOFT_INK, 1.6);
    path(c, 'M-13 28L0 35L13 28L15 36L0 42L-15 36Z', GOLD, SOFT_INK, 1.4);
    line(c, 'M0 42V106', GOLD, 3);
    oval(c, -21, 4, 4, 6, '#D9925F', SOFT_INK, 1.6); oval(c, 21, 4, 4, 6, '#D9925F', SOFT_INK, 1.6);
    path(c, 'M-20 -6Q-20 -22 0 -22Q20 -22 20 -6V5Q19 23 0 24Q-19 23 -20 5Z', '#DF9C69', SOFT_INK, 1.8);
    happyFace(c, '#E97F5F');
    line(c, 'M-8 12Q0 20 8 12', SOFT_INK, 2.4);
    path(c, 'M-24 -7Q-27 -34 0 -36Q27 -34 24 -7Q0 -19 -24 -7Z', '#7A3B22', SOFT_INK, 2);
    line(c, 'M-22 -12Q0 -23 22 -12', GOLD, 2.6);
    path(c, 'M0 -34L6 -25L0 -16L-6 -25Z', GOLD, SOFT_INK, 1.4); dot(c, 0, -25, 2.2, '#E8455F');
    jasmine(c, Array.from({ length: 15 }, (_, i) => { const t = i / 14 * Math.PI; return [-23 * Math.cos(t), 36 + 38 * Math.sin(t)]; }));
    flower(c, 0, 77, 4.5, '#E8455F');
    for (const x of [-7, 7]) oval(c, x, 95, 8, 5.5, '#DF9C69', SOFT_INK, 1.6);
  }
  // Seated on both sides of x = 180, clear of the plate; COUPLE_Y: the middle of their faces.
  const COUPLE_Y = 517;
  function pelaminan(c) {
    path(c, 'M22 760V420Q22 268 180 268Q338 268 338 420V760Z', '#FFF3D2', '#EBC27A', 5);
    path(c, 'M34 760V424Q34 281 180 281Q326 281 326 424V760Z', null, '#F3D79E', 2);
    path(c, 'M26 760V520Q28 474 72 472Q116 474 138 500Q180 482 222 500Q244 474 288 472Q332 474 334 520V760Z', '#D9687C', '#D9A03F', 5);
    for (const [paintOne, x] of [[bride, 74], [groom, 286]]) { c.save(); c.translate(x, COUPLE_Y); paintOne(c); c.restore(); }
    for (const side of [-1, 1]) for (const [x, y, r, color] of [[126, 322, 7, '#FF9FBB'], [110, 306, 7, '#FFFFFF'], [138, 341, 6, '#FFFFFF'], [94, 294, 5.5, '#FF9FBB']]) flower(c, 180 + side * x, y, r, color);
  }

  // ----- the buffet table: its top edge at y = 0; the pattern repeats every TABLE_REPEAT -----
  const TABLE_REPEAT = 48;
  function table(c, left, width, height) {
    c.fillStyle = '#A31C3E'; c.fillRect(left, 0, width, height);
    const from = Math.floor(left / TABLE_REPEAT) - 1, to = Math.ceil((left + width) / TABLE_REPEAT) + 1;
    c.globalAlpha = .35;
    for (let row = 0; row * 40 < height; row++) for (let i = from; i < to; i++) {
      for (const turn of [.785, -.785]) oval(c, (i + (row % 2) / 2) * TABLE_REPEAT, 52 + row * 40, 5, 15, null, '#F2C14E', 2, turn);
    }
    c.globalAlpha = 1;
    for (let i = from; i < to; i++) path(c, `M${i * TABLE_REPEAT} 10q24 36 48 0Z`, '#FFF7EA', INK, 2);
    c.fillStyle = '#FFF7EA'; c.fillRect(left, 0, width, 13);
    line(c, `M${left - 4} 0h${width + 8}`, INK, 3); line(c, `M${left - 4} 9h${width + 8}`, '#E2A82C', 3);
  }

  function heart(c, full = true) {
    path(c, 'M0 12C-24 -4 -11 -20 0 -8C11 -20 24 -4 0 12Z', full ? '#FF4D5E' : '#C9A9B4', INK, 2.6);
    if (full) oval(c, -6, -6, 3, 2.2, '#FFC4CB');
  }

  // ----- the heights: a small picture for each name on the ladder, standing on y = 13, about 30 wide -----
  const LANDMARK_BOX = [-17, -17, 34, 34];
  const W = 1.6; // their outline
  const LANDMARKS = [
    c => { // a wedding cake
      path(c, 'M-11 13V5H11V13Z', '#FFF3E0', INK, W); path(c, 'M-8 5V-2H8V5Z', '#FFD6E0', INK, W); path(c, 'M-5 -2V-8H5V-2Z', '#FFF3E0', INK, W);
      dot(c, 0, -11, 2.4, '#FF5C7A', INK, 1.2);
    },
    c => { // the couple
      path(c, 'M-12 13L-8 0H-1L2 13Z', '#FFFFFF', INK, W); dot(c, -4.5, -5, 4, '#F1C29A', INK, W);
      path(c, 'M1 13V1H12V13Z', '#3A2A5A', INK, W); dot(c, 6.5, -5, 4, '#F1C29A', INK, W);
    },
    c => { path(c, 'M-14 13L0 -10L14 13Z', '#FFE08A', INK, W); path(c, 'M-4 13L0 3L4 13Z', '#B5214A', INK, W); }, // the tent
    c => { // janur kuning: a bent pole with hanging leaves
      line(c, 'M-6 13V-6Q-6 -13 4 -12Q10 -11 10 -4', '#E8B300', 3);
      for (const x of [-2, 2, 6, 10]) line(c, `M${x} -11Q${x + 1} -3 ${x - 1} 3`, '#F7D23A', 1.6);
    },
    c => { line(c, 'M0 13V-13M-10 -9H10M-7 -4H7', INK, 2.6); line(c, 'M-10 -9Q0 -3 10 -9', '#666', 1); }, // a power pole
    c => { // a building
      path(c, 'M-10 13V-10H10V13Z', '#9FB6C8', INK, W);
      for (let y = -6; y < 10; y += 5) for (const x of [-6, 0, 6]) c.fillRect(x - 1.5, y - 1.5, 3, 3);
    },
    c => { // Monas: a white column on its base, the gold flame on top
      path(c, 'M-12 13V9H12V13Z', '#F4F0E6', INK, W); path(c, 'M-2.5 9L-1.5 -7H1.5L2.5 9Z', '#F4F0E6', INK, W);
      path(c, 'M-3 -7H3L2 -9H-2Z', '#F4F0E6', INK, 1.2); path(c, 'M0 -16Q4 -12 0 -9Q-4 -12 0 -16Z', '#F6C453', INK, 1.2);
    },
    c => { // a tall blue tower of glass
      path(c, 'M-7 13V-11L0 -15L7 -11V13Z', '#4E8FD8', INK, W); line(c, 'M0 -14V13', 'rgba(255,255,255,.7)', 1.4);
      for (let y = -8; y < 12; y += 4) line(c, `M-6 ${y}H6`, 'rgba(255,255,255,.45)', 1);
    },
    c => { // the Eiffel tower
      path(c, 'M-11 13Q-4 2 -2 -12H2Q4 2 11 13H6Q2 7 0 7Q-2 7 -6 13Z', '#A0785A', INK, W); line(c, 'M-6 2H6M0 -12V-16', INK, 1.4);
    },
    c => { // Petronas: twin towers and their bridge
      for (const x of [-6, 6]) path(c, `M${x - 4} 13V-6L${x} -15L${x + 4} -6V13Z`, '#C9D2DC', INK, W);
      line(c, 'M-2 -1H2', INK, 2);
    },
    c => { path(c, 'M-8 13L-5 0L-3 -8L-1 -13L0 -17L1 -13L3 -8L5 0L8 13Z', '#B8C8D8', INK, W); }, // Burj Khalifa
    c => { path(c, 'M-15 13L-4 -8L1 -2L5 -11L15 13Z', '#7A8F6A', INK, W); path(c, 'M-6 -4L-4 -8L-1 -4ZM3 -7L5 -11L7 -7Z', '#FFFFFF', null); }, // Jaya Wijaya
    c => { // Everest, with a flag on top
      path(c, 'M-15 13L0 -12L15 13Z', '#8A8FA0', INK, W); path(c, 'M-5 -4L0 -12L5 -4L2 -6L0 -3L-2 -6Z', '#FFFFFF', null);
      line(c, 'M0 -12V-18', INK, 1.2); path(c, 'M0 -18L6 -16L0 -14Z', '#FF4D4D', null);
    },
    c => { // a cloud
      const p = new Path2D('M-12 6Q-16 6 -15 1Q-14 -4 -9 -3Q-8 -10 -1 -10Q6 -10 7 -4Q13 -6 14 0Q16 6 10 6Z'); paint(c, p, '#FFFFFF', INK, W);
    },
    c => { path(c, 'M3 -13A13 13 0 1 0 12 7A10 10 0 1 1 3 -13Z', '#FFF2A8', INK, W); }, // the moon
    c => { dot(c, 0, 0, 11, '#D9583A', INK, W); dot(c, -3, -3, 2.4, '#B23E26', null); dot(c, 4, 3, 1.8, '#B23E26', null); }, // Mars
    c => { // Jupiter
      dot(c, 0, 0, 13, '#E3B98A', INK, W);
      for (const y of [-6, 0, 6]) line(c, `M-11 ${y}Q0 ${y + 2} 11 ${y}`, '#B07A4A', 1.6);
      oval(c, 4, 3, 3, 1.8, '#C0503A');
    },
    c => { // Saturn and its ring
      oval(c, 0, 0, 16, 4.5, null, '#E8CF8E', 2.2, -.3); dot(c, 0, 0, 9, '#EBD49A', INK, W); oval(c, 0, 0, 16, 4.5, null, INK, .8, -.3);
    },
    c => { // the sun, left behind
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; line(c, `M${Math.cos(a) * 11} ${Math.sin(a) * 11}L${Math.cos(a) * 15} ${Math.sin(a) * 15}`, '#FFB020', 2); }
      dot(c, 0, 0, 9, '#FFD23F', INK, W);
    },
    c => { // a spiral galaxy
      for (let k = 0; k < 2; k++) { c.save(); c.rotate(k * Math.PI); line(c, 'M0 0Q8 -2 9 -8Q8 -14 0 -14', '#C7A8FF', 2.6); c.restore(); }
      dot(c, 0, 0, 3.4, '#FFFFFF', null);
    },
  ];
  function landmark(c, i) { // i: the line's place on the ladder; past the last picture, a star
    if (LANDMARKS[i]) { LANDMARKS[i](c); return; }
    path(c, 'M0 -14L4 -4L14 -3L6 3L9 13L0 7L-9 13L-6 3L-14 -3L-4 -4Z', '#FFE14D', INK, W);
  }

  return { INK, FONT, words, landmark, LANDMARK_BOX, dishes, DISH_BOX, tray, TRAY_BOX, goldTray, GOLD_BOX, sparkle, SPARKLE_BOX, arm, plate, PLATE_BOX, fingers,
    cameraman, CAMERA_BOX, lamp, LAMP, LAMP_BOX, face, FACE_BOX, LOOKS, wall, bride, groom, pelaminan, table, TABLE_REPEAT, heart };
})();
