'use strict';
// What the result picture shows: the player's own pile as a frame of the wedding video. share-card.js draws the text around it.
// Dishes, people and how a pile rests come from drawings.js, art.js and scene.js; the words from words.js and results.js.
const PiringCard = (() => {
  const COLORS = { party: '#f2803c', toppled: '#d8384c', caught: '#7a4fd0' };
  const PLATE_Y = 440, PILE_ROOM = 425, SPILL_ROOM = 250, MAX_SCALE = 2.7, MIDDLE = 540;
  // a tall pile is pressed together (never below SQUEEZE) so that its dishes stay large enough to tell apart in a chat
  const WANTED_SCALE = 1.7, SQUEEZE = .4;

  function put(c, x, y, scale, turn, paint) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(scale, scale); paint(c); c.restore();
  }
  const dish = (c, kind, x, y, scale, turn) => put(c, x, y, scale, turn, d => { d.scale(1, FLATTEN[kind] || 1); ART.dishes[kind](d); });

  function room(c, w, h, hasCouple) { // the wedding behind: warm light, curtains, jasmine, the bridal couple, the buffet table
    const light = c.createRadialGradient(w / 2, h * .55, 40, w / 2, h * .55, w * .62);
    light.addColorStop(0, '#FFF7DA'); light.addColorStop(.6, '#FBDFA6'); light.addColorStop(1, '#EE9F62');
    c.fillStyle = light; c.fillRect(0, 0, w, h);
    for (const side of [0, 1]) {
      c.save(); if (side) { c.translate(w, 0); c.scale(-1, 1); }
      const curtain = new Path2D(`M0 0H78Q64 190 34 300Q62 390 40 ${h}H0Z`);
      c.fillStyle = '#B5214A'; c.fill(curtain); c.strokeStyle = ART.INK; c.lineWidth = 6; c.stroke(curtain);
      c.restore();
    }
    for (let i = 0; i <= 26; i++) {
      const t = i / 26, x = 60 + (w - 120) * t, y = 26 + Math.abs(Math.sin(t * Math.PI * 2)) * 34;
      c.beginPath(); c.arc(x, y, 11, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = ART.INK; c.stroke();
    }
    if (hasCouple) { put(c, 168, 340, 1.45, 0, ART.bride); put(c, 290, 340, 1.45, 0, ART.groom); }
    c.fillStyle = '#A31C3E'; c.fillRect(0, PLATE_Y + 38, w, h);
    c.fillStyle = '#FFF7EA'; c.fillRect(0, PLATE_Y + 38, w, 22);
    c.strokeStyle = ART.INK; c.lineWidth = 5; c.beginPath(); c.moveTo(0, PLATE_Y + 38); c.lineTo(w, PLATE_Y + 38); c.stroke();
  }

  function viewfinder(c, w, h, recX) { // what says "this is a video": corners and REC
    c.strokeStyle = '#fff'; c.lineWidth = 12; c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [x, y, dx, dy] of [[100, 72, 1, 1], [w - 100, 72, -1, 1], [100, h - 26, 1, -1], [w - 100, h - 26, -1, -1]]) {
      c.beginPath(); c.moveTo(x, y + 60 * dy); c.lineTo(x, y); c.lineTo(x + 60 * dx, y); c.stroke();
    }
    c.beginPath(); c.arc(recX, 118, 20, 0, 7); c.fillStyle = '#FF2E3E'; c.fill(); c.lineWidth = 5; c.strokeStyle = ART.INK; c.stroke();
    ART.words(c, 'REC', recX + 34, 121, 56, '#fff', 'left');
  }

  function cameraman(c) { // he looks to -x and stands on the left here, so he is mirrored; his lamp is not
    c.save(); c.scale(-1, 1); ART.cameraman(c); c.restore();
    c.translate(-ART.LAMP.x, ART.LAMP.y); ART.lamp(c, { warn: 1, urgent: true, lit: true });
  }

  function art(round) { // round: the finished game
    return (c, slot) => {
      const w = slot.width, h = slot.height, pile = round.pile, lean = round.lean;
      c.save(); c.translate(slot.x, slot.y);
      const spilled = round.endReason === 'toppled', caught = round.endReason === 'caught';
      room(c, w, h, !spilled && !caught); // else the cameraman or the spill needs their place
      // after a spill the lower half stays, leaning hard, and the rest is in the air above it
      const stays = !spilled ? pile.length : pile.length < 2 ? 0 : Math.ceil(pile.length * .45); // a single dish does not stay
      const tall = (stays < pile.length ? pile[stays].bottom : round.height) + 40, space = spilled ? SPILL_ROOM : PILE_ROOM;
      const press = Math.max(SQUEEZE, Math.min(1, space / (tall * WANTED_SCALE)));
      const scale = Math.min(MAX_SCALE, space / (tall * press)), rise = scale * press; // rise: pixels up per unit of height
      const way = lean >= 0 ? 1 : -1; // where it fell
      const xs = settledPile(pile);

      if (caught) { // the beam, from the cameraman over the plate
        const beam = c.createLinearGradient(250, 0, w - 100, 0);
        beam.addColorStop(0, 'rgba(255,255,255,.95)'); beam.addColorStop(1, 'rgba(255,255,255,.1)');
        c.fillStyle = beam; c.beginPath(); c.moveTo(232, 232); c.lineTo(w, 90); c.lineTo(w, PLATE_Y + 38); c.closePath(); c.fill();
      }

      put(c, MIDDLE, PLATE_Y, Math.max(1.5, Math.min(2.4, scale * 1.15)), 0, ART.plate);

      pile.slice(0, stays).forEach((item, i) => {
        const bend = spilled ? way * .0011 * item.bottom * item.bottom * (110 / Math.max(110, tall - 40)) : lean * 30 * (item.bottom / tall);
        dish(c, item.kind, MIDDLE + (xs[i] + bend) * scale, PLATE_Y - item.bottom * rise, scale, item.tilt + (spilled ? way * .16 : lean * .2));
      });
      if (spilled) {
        const flying = pile.slice(stays), from = stays ? pile[stays - 1].bottom * rise : 0;
        const size = Math.max(1.15, scale);
        flying.slice(-9).forEach((item, k, all) => {
          const t = (k + 1) / all.length;
          const x = MIDDLE + way * (55 + 330 * t), y = PLATE_Y - from - 40 - 150 * Math.sin(t * 2.4) + 190 * t * t;
          dish(c, item.kind, x, Math.min(PLATE_Y + 34, y), size, way * (.5 + 2.1 * t));
        });
        ART.words(c, WORDS.ending.spilled, MIDDLE - way * 265, 201, 88, '#FFE14D'); // between REC and the guest
      }

      if (caught) put(c, 160, 292, 2.2, 0, cameraman);
      // the guest, on the side nothing fell to
      const faceX = spilled && way > 0 ? 210 : 862;
      put(c, faceX, spilled ? 362 : 335, spilled ? 2.25 : 2.5, spilled ? way * -.12 : 0, d => ART.face(d, caught || spilled ? 'shock' : 'calm'));

      viewfinder(c, w, h, spilled && way < 0 ? w - 260 : 150); // not where the dishes fly
      c.fillStyle = ART.INK; c.fillRect(0, 0, w, 8);
      c.restore();
    };
  }

  // What ShareCard.makePicture needs. link: the game's address, written on the picture without https://
  function options(round, link) {
    const n = round.pile.length, result = describeRound(round), words = WORDS.picture;
    const score = fillWords(words.score, { score: result.score });
    return {
      fileName: 'piring-kondangan.jpg', header: WORDS.start.name, title: result.title.replace('Dikit Lagi', 'Dikit\u00a0Lagi'), // not "Dikit / Lagi Padahal"
      // fewer than 2 dishes: no dish line, the score takes its place so that there is no hole
      fact: n >= 2 ? fillWords(words.dishes, { n }) + (standsOut(round) || words.onOnePlate) : score,
      score: n >= 2 ? `${score}. ${words.dare}` : words.dare,
      address: link.replace(/^https?:\/\//, ''), maker: 'Dibuat oleh Adam Mudianto', color: COLORS[round.endReason], drawArt: art(round),
    };
  }

  return { options };
})();
