'use strict';
// What everything looks like. All of it is canvas code, sharp on every phone, a few KB; only the guests' portraits are image files.
// Each painter draws around its own (0, 0) on the context it is given, in view units (the screen is 360 x 740).
// BOX = [left, top, width, height] around (0, 0), ready for a sprite cache.
// Dishes stand on (0, 0): the middle of their bottom edge.
const ART = (() => {
  const INK = '#2A1020', LINE = 2.4;
  const FONT = '"Plus Jakarta Sans", "Segoe UI", Roboto, sans-serif';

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
    c.font = `800 ${size}px ${FONT}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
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
    escampur(c) { // es campur in a footed glass, shaved ice on top
      path(c, 'M-10 0H10L4 -4L3 -9L-3 -9L-4 -4Z', '#F3E7EE');
      path(c, 'M-22 -24Q-21 -12 -5 -9H5Q21 -12 22 -24Z', '#E8456F');
      for (const [x, y, f] of [[-14, -19, '#4CB84A'], [-4, -15, '#F5B331'], [7, -18, '#FFFFFF'], [14, -21, '#EF3B4F']]) path(c, `M${x} ${y}h5v4h-5Z`, f, null);
      path(c, 'M-24 -24C-23 -38 23 -38 24 -24Z', '#F7FAFD');
      line(c, 'M-15 -27Q-8 -33 -2 -28Q5 -24 12 -31', '#E3204F', 3.2);
      dot(c, 2, -38, 4, '#D8102E', INK, 1.8); dot(c, 1, -39.5, 1.2, '#FFC9C4');
    },
    pete(c) { // two green pods and beans in red sambal
      for (const [y, f] of [[-6, '#4F9A2F'], [-11, '#3F8A24']]) {
        path(c, `M-38 ${y}Q-34 ${y - 7} -24 ${y - 6}Q-16 ${y - 10} -6 ${y - 6}Q4 ${y - 10} 12 ${y - 6}Q20 ${y - 8} 24 ${y - 3}Q14 ${y + 2} -38 ${y}Z`, f);
      }
      path(c, 'M-4 0Q-6 -12 10 -13Q30 -14 32 -4Q30 1 14 0Z', '#C81E10');
      for (const [x, y] of [[4, -8], [12, -10], [20, -8], [14, -5]]) oval(c, x, y, 3, 2.2, '#C9DE76', INK, 1.4);
    },
    telur(c) { // eggs under red balado, one cut to its yolk
      path(c, 'M-32 0Q-34 -8 -20 -9H20Q34 -8 32 0Z', '#C9200E');
      for (const x of [-13, 12]) { oval(c, x, -11, 11, 8, '#FBF6EA', INK); path(c, `M${x - 11} -13Q${x} -24 ${x + 11} -13Q${x} -9 ${x - 11} -13Z`, '#D7261A', INK, 1.6); }
      oval(c, 0, -8, 10, 6, '#FBF6EA', INK); oval(c, 0, -9, 5, 3.4, '#F5A915', INK, 1.4);
    },
    mie(c) { // mie goreng with a fried egg on top
      path(c, 'M-36 0Q-38 -20 0 -24Q38 -20 36 0Z', '#C27F30');
      for (const d of ['M-28 -8q8 -8 16 0t16 0t16 0', 'M-24 -15q8 -7 16 0t16 0t14 0', 'M-30 -3q10 -5 20 0t20 0t18 0']) line(c, d, '#E6AF5C', 2.6);
      path(c, 'M-14 -24Q-14 -32 0 -31Q16 -32 15 -24Q8 -20 0 -21Q-8 -20 -14 -24Z', '#FFFDF4');
      dot(c, 1, -26, 4.4, '#F6A011', INK, 1.6);
      oval(c, -26, -14, 5, 2.4, '#3F9A32', INK, 1.4); oval(c, 25, -12, 3, 3, '#E2321E', INK, 1.4);
    },
    martabak(c) { // three thick slices of martabak manis: honeycomb, chocolate and cheese between, a brown top
      for (const [x, y] of [[-15, 0], [15, 0], [0, -14]]) {
        path(c, `M${x - 14} ${y}V${y - 13}H${x + 14}V${y}Z`, '#F2C24F');
        line(c, `M${x - 14} ${y - 6}H${x + 14}`, '#3A2014', 3);
        path(c, `M${x - 14} ${y - 13}V${y - 15}H${x + 14}V${y - 13}Z`, '#A35A1D');
        for (const dx of [-8, 0, 8]) line(c, `M${x + dx} ${y - 2}v-2M${x + dx + 3} ${y - 9}v-2`, '#C98A1E', 1.6);
      }
    },
    mendoan(c) { // two floppy slabs of tempe in a thin batter with spring onion
      for (const [y, shift, fill] of [[0, 3, '#E2AE52'], [-7, -3, '#F1C76E']]) {
        path(c, `M${-41 + shift} ${y - 2}Q${-38 + shift} ${y - 9} ${-20 + shift} ${y - 7}T${14 + shift} ${y - 7}T${38 + shift} ${y - 6}Q${42 + shift} ${y - 1} ${30 + shift} ${y}Q${8 + shift} ${y - 2} ${-12 + shift} ${y}T${-41 + shift} ${y - 2}Z`, fill);
        for (const x of [-30, -16, -3, 11, 25]) { oval(c, x + shift, y - 4, 3, 1.5, '#FBE6B4'); line(c, `M${x + 5 + shift} ${y - 5}l3 1.5`, '#3F9A32', 2.2); }
      }
    },
    lumpia(c) { // two fried rolls, their filling at the end
      for (const [x, y] of [[-3, 0], [3, -8]]) {
        const p = new Path2D(); p.roundRect(x - 39, y - 10, 78, 10, 5); paint(c, p, '#D98A2B');
        line(c, `M${x - 30} ${y - 7}h48`, '#F8C466', 2.6);
        for (const dx of [-18, 2, 18]) line(c, `M${x + dx} ${y - 9}l5 8`, '#A85A14', 1.8);
        oval(c, x + 35, y - 5, 4.6, 5, '#FBE9BE', INK, 2); dot(c, x + 34, y - 6, 1.5, '#F07A1E'); dot(c, x + 36, y - 3.4, 1.4, '#4FA83A');
      }
    },
    siomay(c) { // steamed dumplings and a roll of cabbage under peanut sauce
      path(c, 'M-34 0Q-36 -5 -26 -6H28Q36 -5 34 0Z', '#A8692C');
      path(c, 'M10 -1Q8 -17 22 -18Q35 -16 32 -1Z', '#BFE08A'); line(c, 'M15 -4Q15 -13 22 -14M22 -3Q23 -9 28 -12', '#6FA83E', 2);
      for (const [x, y] of [[-20, -1], [3, -1]]) {
        path(c, `M${x - 13} ${y}Q${x - 16} ${y - 12} ${x - 9} ${y - 17}Q${x} ${y - 21} ${x + 9} ${y - 17}Q${x + 16} ${y - 12} ${x + 13} ${y}Z`, '#FBEBC4');
        line(c, `M${x - 7} ${y - 4}l-1 -7M${x} ${y - 3}v-7M${x + 7} ${y - 4}l1 -7`, '#D3AE6B', 1.8);
        path(c, `M${x - 11} ${y - 15}Q${x} ${y - 24} ${x + 11} ${y - 15}Q${x + 9} ${y - 8} ${x + 5} ${y - 13}Q${x} ${y - 7} ${x - 4} ${y - 13}Q${x - 8} ${y - 9} ${x - 11} ${y - 15}Z`, '#B9742F', INK, 1.6);
        dot(c, x - 2, y - 17, 1.6, '#E8331B'); dot(c, x + 4, y - 16, 1.4, '#F3D08A');
      }
    },
    kambing(c) { // kambing guling: a rack of ribs off the spit, the bones sticking out
      for (const x of [-22, -8, 6]) { line(c, `M${x} -8L${x - 14} -21`, INK, 7.5); line(c, `M${x} -8L${x - 14} -21`, '#FFF2D8', 4); }
      path(c, 'M-34 -2Q-36 -14 -22 -15Q-6 -20 12 -19Q36 -19 38 -8Q38 1 24 0H-26Q-33 1 -34 -2Z', '#8F3D14');
      path(c, 'M-28 -9Q-10 -16 10 -15Q26 -15 33 -9Q14 -11 -2 -9T-28 -9Z', '#D8772A', null);
      line(c, 'M-18 -3l3 -7M-4 -3l3 -8M10 -3l3 -8M24 -3l2 -7', '#4E1C08', 2.6);
      path(c, 'M22 -17q8 -8 15 -3q-6 8 -15 3Z', '#4DAA47', INK, 1.5);
    },
    ikan(c) { // a whole grilled fish with a slice of lime
      path(c, 'M26 -8L45 -17Q42 -8 46 0Z', '#8A4A1C');
      path(c, 'M-10 -14Q2 -22 16 -14Z', '#8A4A1C', INK, 2);
      path(c, 'M-45 -6Q-34 -17 -8 -16Q18 -16 31 -8Q16 1 -8 0Q-34 1 -45 -6Z', '#C97A2E');
      path(c, 'M-40 -5Q-26 -1 -8 -1.5Q12 -1 25 -6Q4 -5 -10 -5T-40 -5Z', '#F0B968', null);
      line(c, 'M-10 -14l5 11M2 -14l5 10M14 -12l4 8', '#4A210C', 3);
      line(c, 'M-25 -14Q-19 -8 -25 -2', INK, 2); dot(c, -34, -8.5, 2.6, '#FFFFFF', INK, 1.6);
      dot(c, -16, -13, 5.4, '#D9EE8A', '#4C9A2F', 2.2); line(c, 'M-20 -13h8M-16 -17v8', '#8FBF45', 1.2);
    },
    klepon(c) { // green balls rolled in coconut, on a banana leaf
      path(c, 'M-32 -2Q-16 -6 0 -4T32 -3Q20 2 0 0T-32 -2Z', '#2F8A3A', INK, 2);
      for (const [x, y] of [[-17, -10], [17, -10], [0, -10], [0, -18]]) {
        dot(c, x, y, 9.4, '#6CC24A', INK);
        for (const [dx, dy, t] of [[-5, -2, .5], [0, -6, -.3], [5, -1, .9], [-1, 1, 0], [2, 6, .4], [-5, 5, -.7]]) oval(c, x + dx, y + dy, 2.6, 1.2, '#FFFFFF', null, 0, t);
      }
    },
    onde(c) { // onde-onde: sesame balls, one cut open to its mung bean paste
      for (const [x, y] of [[-18, -10], [0, -19], [18, -10]]) {
        dot(c, x, y, 10, '#D89A48', INK);
        for (const [dx, dy, t] of [[-5, -3, .5], [0, -6, -.4], [5, -3, .8], [-6, 3, 0], [6, 3, -.6], [0, 0, .3], [-2, 6, .2]]) oval(c, x + dx, y + dy, 1.9, 1.1, '#FFF3D0', null, 0, t);
      }
      dot(c, 0, -9, 9, '#D89A48', INK); dot(c, 0, -9, 6.6, '#FBEBC8', INK, 1.3); dot(c, 0, -9, 4.4, '#A9B34A');
    },
    gado(c) { // gado-gado: greens, bean sprouts, tofu and egg under peanut sauce
      path(c, 'M-37 0Q-40 -10 -28 -12Q-24 -19 -12 -17Q0 -23 12 -17Q26 -20 29 -12Q40 -9 37 0Z', '#5DB04A');
      line(c, 'M-32 -4q5 -5 10 -2M-20 -3q4 -6 9 -2M14 -3q6 -5 10 -1M26 -4q4 -4 7 -1', '#F6F2D6', 2.4);
      path(c, 'M-34 -6l7 -5l6 5l-6 4Z', '#F07A1E', INK, 1.5); path(c, 'M23 -9h9v7h-9Z', '#F0CE86', INK, 1.6);
      path(c, 'M-21 -13Q-14 -23 0 -22Q17 -23 22 -13Q18 -5 13 -11Q8 -3 2 -10Q-4 -2 -9 -10Q-16 -5 -21 -13Z', '#B06C2B');
      oval(c, -4, -18, 8.5, 5, '#FFFDF4', INK, 1.8); dot(c, -4, -18, 3, '#F6A011');
      path(c, 'M7 -19q6 -6 11 1q-6 4 -11 -1Z', '#E2321E', INK, 1.5);
    },
    ketupat(c) { // a woven diamond of palm leaf, its ends hanging out
      line(c, 'M-30 -9Q-38 -12 -40 -4M30 -9Q39 -13 40 -4', INK, 6); line(c, 'M-30 -9Q-38 -12 -40 -4M30 -9Q39 -13 40 -4', '#A9CC4A', 3);
      const shape = new Path2D('M-34 -9L-9 -20Q0 -22 9 -20L34 -9L9 0H-9Z');
      paint(c, shape, '#CFE06A', null);
      c.save(); c.clip(shape);
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) if ((i + j) % 2) {
        const x = (i - j) * 5.6, y = -10 + (i + j) * 2.6;
        path(c, `M${x} ${y - 2.6}l5.6 2.6l-5.6 2.6l-5.6 -2.6Z`, '#6FA62F', null);
      }
      c.restore(); paint(c, shape, null);
    },
    udang(c) { // two curled prawns in red sauce
      path(c, 'M-34 0Q-34 -5 -20 -5H22Q34 -5 34 0Z', '#C1250F', INK, 2);
      for (const x of [-16, 15]) {
        path(c, `M${x + 13} -3Q${x + 17} -15 ${x} -15Q${x - 16} -15 ${x - 14} -3Q${x - 9} 0 ${x - 6} -4Q${x - 4} -8 ${x} -7Q${x + 5} -7 ${x + 6} -2Z`, '#F9783A');
        line(c, `M${x - 11} -8l5 2M${x - 5} -14l2 6M${x + 4} -14l-1 6M${x + 12} -9l-6 2`, '#FFD0A8', 2);
        path(c, `M${x + 6} -2l3 -4l7 1l2 5Z`, '#D9421C', INK, 1.5); dot(c, x - 12, -6, 1.3, INK);
      }
    },
    lapis(c) { // kue lapis: two slices of pink, white and green layers
      for (const [x, y] of [[-18, 0], [18, 0]]) {
        const w = 16;
        ['#4FB868', '#FFF3EA', '#F2698F', '#FFF3EA', '#4FB868', '#FFF3EA', '#E8336A'].forEach((fill, i) => { c.fillStyle = fill; c.fillRect(x - w, y - 2.5 * (i + 1), w * 2, 2.6); });
        path(c, `M${x - w} ${y}V${y - 17.5}H${x + w}V${y}Z`, null); line(c, `M${x - w + 4} ${y - 15.6}h9`, '#FFB3C9', 1.8);
      }
    },
    pempek(c) { // pempek kapal selam, cut to its egg, in dark cuko with noodles and cucumber
      path(c, 'M-39 0Q-41 -6 -28 -7H28Q41 -6 39 0Z', '#4A1E0C');
      line(c, 'M12 -6q4 -5 8 0t8 0t8 0', '#F6D45C', 3);
      path(c, 'M-34 -5Q-32 -20 -9 -20Q12 -20 14 -5Q-10 0 -34 -5Z', '#EBC084');
      line(c, 'M-27 -12Q-20 -17 -10 -17', '#FFF0CE', 3);
      oval(c, 6, -10, 11, 8, '#FFF6E2', INK, 2); oval(c, 6, -10, 6, 4.4, '#F5A915', INK, 1.4);
      for (const [x, y] of [[21, -9], [28, -7], [25, -13]]) path(c, `M${x - 3} ${y - 3}h6v6h-6Z`, '#BFE58C', '#2F7A2A', 1.6);
    },
    dawet(c) { // es dawet in a tall straight glass: palm sugar below, green cendol, coconut milk and ice
      path(c, 'M-18 0L-22 -32H22L18 0Z', '#FBF6E8');
      path(c, 'M-17 -1.4L-18.4 -11Q0 -14 18.4 -11L17 -1.4Z', '#8A4513', null);
      for (const [x, y, t] of [[-12, -14, .4], [-4, -11, -.5], [5, -14, .3], [13, -12, -.4], [-9, -20, -.3], [1, -18, .6], [10, -20, -.2]]) { line(c, `M${x - 3} ${y - t * 5}q3 ${t * 10} 7 0`, '#2E8B3D', 4.2); line(c, `M${x - 3} ${y - t * 5}q3 ${t * 10} 7 0`, '#6CCB52', 2.4); }
      oval(c, 0, -32, 22, 4.4, '#FFFFFF', INK); path(c, 'M-10 -33l6 -5l7 3l-3 4Z', '#DDF0F8', INK, 1.6); path(c, 'M5 -33l4 -4l6 3l-3 3Z', '#DDF0F8', INK, 1.6);
      line(c, 'M-15 -26L-13 -6', '#FFFFFF', 2.6);
    },
    ayam(c) { // a fried drumstick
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
  const PLATE_BOX = [-56, -13, 112, 37]; // a plate for one dish (food3d.js, PLATE_SCALE)
  function plate(c) {
    oval(c, 0, 6, 52, 12, '#C9D2E6', INK); oval(c, 0, 2, 52, 11, '#FFFFFF', INK);
    oval(c, 0, 2, 42, 7, null, '#4F86D9', 2.5);
  }
  function fingers(c) { for (const x of [-24, -12]) oval(c, x, 16, 6.5, 5, '#D9925F', INK); }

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

  // A finger that stays down, in the green of the smile: the hint for holding. In the box of a face, but nobody's face.
  function holding(c) {
    dot(c, 0, -15, 33, 'rgba(125, 255, 178, .18)');
    const track = new Path2D(), held = new Path2D();
    track.arc(0, -15, 30, 0, Math.PI * 2); held.arc(0, -15, 30, -Math.PI / 2, Math.PI);
    paint(c, track, null, 'rgba(255, 255, 255, .35)', 7); paint(c, held, null, '#7dffb2', 7);
    path(c, 'M-9 -13Q-9 -22 0 -22Q9 -22 9 -13V9Q17 5 21 13Q29 10 32 18Q37 19 36 28Q36 42 27 51H-5Q-14 44 -20 33L-29 20Q-31 13 -25 11Q-20 10 -16 16L-9 24Z', '#FFF7EA');
    line(c, 'M9 9V22M21 13V23M32 18V25', INK, 2);
  }

  // ----- the guest's face (hud): hungry | calm | shock, for each look the player can choose -----
  // Eight portraits, pictures in guests/ (Adam's sheet, cut by tools/cut_guests.py). A picture has one expression, so the mood is told by
  // what is drawn over it: stars for the smile, a drop and a tilt in a cold light for a fright.
  const FACE_BOX = [-52, -52, 104, 104], FACE_RADIUS = 46;
  // Every guest there has been, in this order for good: a friend's link holds the number, and the board, the server and older pages
  // the name. [who they are, for the 3D sleeve and the name given; the picture, when it is another one's]. Without one of their own
  // they can no longer be chosen, and are shown as the guest most like them.
  const GUESTS = {
    cowok: ['cowok'], cewek: ['cewek'], hijab: ['hijab'], 'cowok-ikal': ['cowok'], 'cewek-bob': ['cewek', 'cewek-kuncir'], 'hijab-navy': ['hijab', 'hijab'],
    'cowok-gondrong': ['cowok'], 'cewek-sanggul': ['cewek'], 'hijab-sage': ['hijab', 'hijab'], 'cowok-peci': ['cowok'], 'cewek-kuncir': ['cewek'],
    'hijab-turban': ['hijab', 'hijab'], 'cowok-ash': ['cowok', 'cowok'],
  };
  const LOOKS = Object.keys(GUESTS);
  const CHOICES = ['cowok', 'cewek', 'cowok-ikal', 'hijab', 'cowok-peci', 'cewek-sanggul', 'cowok-gondrong', 'cewek-kuncir']; // in the order of the slider
  const guestOf = look => Object.hasOwn(GUESTS, look) ? GUESTS[look] : GUESTS.cowok;
  const baseLook = look => guestOf(look)[0];
  const choiceOf = look => guestOf(look)[1] || (CHOICES.includes(look) ? look : CHOICES[0]); // whose picture it is
  // The pictures come when they are asked for. One that did not arrive is asked for again the next time.
  const portraits = new Map(); // choice -> { image, isReady, done: a promise, true once it is there }
  function loadFace(look) {
    const choice = choiceOf(look);
    if (look === 'bot' || typeof Image === 'undefined') return Promise.resolve(false);
    if (!portraits.has(choice)) {
      const portrait = { image: new Image(), isReady: false };
      portraits.set(choice, portrait);
      portrait.done = new Promise(done => {
        portrait.image.onload = () => { portrait.isReady = true; done(true); };
        portrait.image.onerror = () => { portraits.delete(choice); done(false); };
      });
      portrait.image.src = `./guests/${choice}.webp`;
    }
    return portraits.get(choice).done;
  }
  // The player's own photo (src/photo.js), only on their own screen. OWN is no guest: it is in no list, and is never sent.
  const OWN = 'own-photo';
  let ownPhoto = null;
  const setOwnPhoto = image => { ownPhoto = image; }, hasOwnPhoto = () => !!ownPhoto;
  const isFaceReady = look => look === 'bot' || (look === OWN && !!ownPhoto) || !!(portraits.get(choiceOf(look)) || {}).isReady;
  const FACE_GROUND = '#EDD6DC'; // a soft blush, behind the bot
  function robot(c, mood) { // the bot: nobody can take it for a person
    dot(c, 0, 0, 46, FACE_GROUND);
    line(c, 'M0 -24V-33', INK, 3.5); dot(c, 0, -35, 4.5, '#F2C14E');
    for (const x of [-31, 31]) dot(c, x, 0, 6, '#8FA3B8');
    const box = new Path2D(); box.roundRect(-29, -24, 58, 48, 13); paint(c, box, '#C9D6E2');
    const screen = new Path2D(); screen.roundRect(-22, -16, 44, 31, 9); paint(c, screen, '#22303F', null);
    if (mood === 'calm') line(c, 'M-14 -3Q-9.5 -9 -5 -3M5 -3Q9.5 -9 14 -3M-7 6Q0 11 7 6', '#7dffb2', 3);
    else if (mood === 'shock') { line(c, 'M-13 -9L-6 -2M-6 -9L-13 -2M6 -9L13 -2M13 -9L6 -2', '#ff8c8c', 3); dot(c, 0, 8, 3.5, null, '#ff8c8c', 2.5); }
    else { for (const x of [-9.5, 9.5]) dot(c, x, -5, 4, '#7dd3ff'); line(c, 'M-6 7H6', '#7dd3ff', 3); }
  }
  function face(c, mood = 'hungry', look = 'cowok') {
    if (look === 'bot') { robot(c, mood); return; }
    const R = FACE_RADIUS;
    dot(c, 0, 0, R, '#E3C3A0'); // the paper of the pictures, no ring (Adam: plain, no border)
    c.save(); const clip = new Path2D(); clip.arc(0, 0, R, 0, 6.2832); c.clip(clip);
    if (isFaceReady(look)) {
      if (mood === 'shock') { c.rotate(-.16); c.scale(1.1, 1.1); }
      c.imageSmoothingQuality = 'high';
      c.drawImage(look === OWN && ownPhoto ? ownPhoto : portraits.get(choiceOf(look)).image, -R, -R, R * 2, R * 2);
      if (mood === 'shock') dot(c, 0, 0, R, 'rgba(70, 90, 190, .26)');
    } else { dot(c, 0, -9, 15, '#B58F70'); oval(c, 0, 38, 30, 27, '#B58F70'); } // until it is there: somebody
    c.restore();
    if (mood === 'shock') path(c, 'M34 -34q9 13 0 17q-9 -4 0 -17Z', '#8FD8FF', INK, 1.6);
    if (mood === 'calm') for (const [x, y, r] of [[-34, -30, 6], [36, -22, 4]]) path(c, `M${x} ${y - r}L${x + r * .3} ${y - r * .3}L${x + r} ${y}L${x + r * .3} ${y + r * .3}L${x} ${y + r}L${x - r * .3} ${y + r * .3}L${x - r} ${y}L${x - r * .3} ${y - r * .3}Z`, '#FFF3A8', INK, 1.2);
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
  // The pictures by name (the list above, in its order), and the new ones of the longer ladder.
  const PICTURES = Object.fromEntries(['cake', 'couple', 'tent', 'janur', 'pole', 'building', 'monas', 'tower', 'eiffel', 'petronas', 'burj',
    'mountain', 'everest', 'cloud', 'moon', 'mars', 'jupiter', 'saturn', 'sun', 'galaxy'].map((name, k) => [name, LANDMARKS[k]]));
  Object.assign(PICTURES, {
    palm: c => { line(c, 'M1 13Q3 0 0 -8', '#8A5A2B', 3); for (const d of ['M0 -8Q-8 -14 -15 -8', 'M0 -8Q8 -14 15 -8', 'M0 -8Q-4 -16 -10 -15', 'M0 -8Q5 -16 11 -15']) line(c, d, '#3E9A3A', 3); dot(c, 2, -6, 2.4, '#7A4A1E', null); },
    clock: c => { // Jam Gadang: a tower with a clock and a curved gonjong roof
      path(c, 'M-6 13V-6H6V13Z', '#F3EDE0', INK, W); dot(c, 0, -1, 3.4, '#FFFFFF', INK, 1.2);
      path(c, 'M-10 -6Q-6 -9 0 -9Q6 -9 10 -6L7 -14Q4 -9 0 -9Q-4 -9 -7 -14Z', '#B5214A', INK, W);
    },
    statue: c => { path(c, 'M0 13V4M-15 -4Q-8 -2 -3 -8L0 -14L3 -8Q8 -2 15 -4Q8 4 0 4Q-8 4 -15 -4Z', '#3FA19A', INK, W); dot(c, 0, -10, 2.2, '#E8C15A', null); }, // GWK
    bridge: c => { line(c, 'M-15 6H15', INK, 2.4); for (const x of [-7, 7]) line(c, `M${x} 13V-13`, '#D9583A', 3); line(c, 'M-15 6L-7 -12L-1 6M1 6L7 -12L15 6', '#888', 1.1); }, // Suramadu
    spire: c => { path(c, 'M-6 13L-4 -6L0 -16L4 -6L6 13Z', '#9EC3E6', INK, W); line(c, 'M-3 0H3M-3 6H3', '#FFFFFF', 1); }, // Autograph Tower
    volcano: c => { path(c, 'M-15 13L-5 -6H5L15 13Z', '#8B6A55', INK, W); path(c, 'M-5 -6Q-8 -12 -3 -14Q0 -18 4 -14Q9 -13 5 -6Z', '#E9E4F2', INK, 1.2); },
    plane: c => { path(c, 'M-14 2L10 -2Q15 -2 15 0Q15 2 10 2L-14 0ZM-2 -1L-8 -10H-5L4 -1ZM-2 1L-8 10H-5L4 1ZM-13 0L-15 -5H-12L-9 0Z', '#F3F6FA', INK, 1.4); },
    station: c => { line(c, 'M-14 0H14', INK, 2); for (const x of [-11, 11]) path(c, `M${x - 3} -9H${x + 3}V9H${x - 3}Z`, '#3A6FD0', INK, 1.2); path(c, 'M-4 -3H4V3H-4Z', '#E6E6E6', INK, 1.2); },
    satellite: c => { path(c, 'M-4 -4H4V4H-4Z', '#E8C15A', INK, 1.4); for (const s of [-1, 1]) path(c, `M${s * 5} -3H${s * 15}V3H${s * 5}Z`, '#3A6FD0', INK, 1.2); line(c, 'M0 4L0 9M-3 11Q0 7 3 11', INK, 1.4); }, // Palapa
  });
  // One picture for each height in WORDS.heights, in its order.
  const LADDER_PICTURES = ['cake', 'couple', 'tent', 'janur', 'pole', 'palm', 'clock', 'statue', 'monas', 'bridge', 'tower', 'building', 'eiffel',
    'spire', 'petronas', 'burj', 'volcano', 'volcano', 'volcano', 'mountain', 'mountain', 'mountain', 'everest', 'cloud', 'plane', 'station',
    'satellite', 'moon', 'mars', 'jupiter', 'saturn', 'sun', 'galaxy'];
  function landmark(c, i) { // i: the line's place on the ladder; past the last picture, a star
    const picture = PICTURES[LADDER_PICTURES[i]];
    if (picture) { picture(c); return; }
    path(c, 'M0 -14L4 -4L14 -3L6 3L9 13L0 7L-9 13L-6 3L-14 -3L-4 -4Z', '#FFE14D', INK, W);
  }

  return { INK, FONT, words, landmark, LANDMARK_BOX, LADDER_PICTURES, dishes, DISH_BOX, tray, TRAY_BOX, goldTray, GOLD_BOX, sparkle, SPARKLE_BOX, arm, plate, PLATE_BOX, fingers,
    cameraman, CAMERA_BOX, lamp, LAMP, LAMP_BOX, holding, face, FACE_BOX, LOOKS, CHOICES, choiceOf, baseLook, loadFace, isFaceReady, OWN, setOwnPhoto, hasOwnPhoto, wall, bride, groom, pelaminan, table, TABLE_REPEAT, heart };
})();
