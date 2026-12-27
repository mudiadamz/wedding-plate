'use strict';
// What the result picture shows: the player's own pile as a frame of the wedding video, and the guest the player chose as a
// sticker on it. share-card.js draws the text around it. The frame is a 3D photo when the round was in 3D, else drawn flat.
// Dishes, people and how a pile rests come from drawings.js, art.js and scene.js; the words from words.js and results.js.
const PiringCard = (() => {
  const COLORS = { party: '#f2803c', toppled: '#d8384c', caught: '#7a4fd0' };
  const MAX_SCALE = 2.7, MIDDLE = 540, WIDE = 1080; // the flat drawing is made 1080 wide, as tall as the photo asks
  let PLATE_Y = 440; // set for each drawing: the plate stands near the bottom, over the caption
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
    if (hasCouple) { put(c, 168, PLATE_Y - 100, 1.45, 0, ART.bride); put(c, 290, PLATE_Y - 100, 1.45, 0, ART.groom); }
    c.fillStyle = '#A31C3E'; c.fillRect(0, PLATE_Y + 38, w, h);
    c.fillStyle = '#FFF7EA'; c.fillRect(0, PLATE_Y + 38, w, 22);
    c.strokeStyle = ART.INK; c.lineWidth = 5; c.beginPath(); c.moveTo(0, PLATE_Y + 38); c.lineTo(w, PLATE_Y + 38); c.stroke();
  }

  function viewfinder(c, w, h, recX) { // what says "this is a video": corners and REC
    c.strokeStyle = '#fff'; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round';
    const at = 30, arm = 50;
    for (const [x, y, dx, dy] of [[at, at, 1, 1], [w - at, at, -1, 1], [at, h - at, 1, -1], [w - at, h - at, -1, -1]]) {
      c.beginPath(); c.moveTo(x, y + arm * dy); c.lineTo(x, y); c.lineTo(x + arm * dx, y); c.stroke();
    }
    c.beginPath(); c.arc(recX, 74, 15, 0, 7); c.fillStyle = '#FF2E3E'; c.fill(); c.lineWidth = 4; c.strokeStyle = ART.INK; c.stroke();
    ART.words(c, 'REC', recX + 26, 76, 42, '#fff', 'left');
  }

  function cameraman(c) { // he looks to -x and stands on the left here, so he is mirrored; his lamp is not
    c.save(); c.scale(-1, 1); ART.cameraman(c); c.restore();
    c.translate(-ART.LAMP.x, ART.LAMP.y); ART.lamp(c, { warn: 1, urgent: true, lit: true });
  }

  // The 3D photo (a canvas) or the flat drawing, then what says it is the wedding video.
  function art(round, photo) {
    return (c, slot) => {
      const w = slot.width, h = slot.height, way = round.lean >= 0 ? 1 : -1;
      const spilled = round.endReason === 'toppled', caught = round.endReason === 'caught';
      c.save(); c.translate(slot.x, slot.y);
      if (photo) {
        c.drawImage(photo, 0, 0, w, h);
        if (caught) put(c, 64, h * .42, 1.5, 0, d => ART.lamp(d, { warn: 1, urgent: true, lit: true })); // where the light comes from
        if (spilled) ART.words(c, WORDS.ending.spilled, way > 0 ? 170 : w - 170, 150, 70, '#FFE14D');
      } else { // drawn 1080 wide, and made to fit the photo
        const k = w / WIDE;
        c.save(); c.scale(k, k); flat(c, round, h / k); c.restore();
      }
      const recX = spilled && way < 0 ? w - 190 : 64; // not where the dishes fly
      viewfinder(c, w, h, recX);
      heightTag(c, w, round, recX === 64);
      c.restore();
    };
  }
  // How high the pile came, on the ladder: its picture and name at the top, across from REC.
  function heightTag(c, w, round, onRight) {
    const reached = reachedLine(round);
    if (!reached) return;
    const word = reached.word.toUpperCase();
    let size = 38;
    c.font = `800 ${size}px ${ART.FONT}`;
    const room = w - 300, wide = c.measureText(word).width;
    if (wide > room) size = Math.floor(size * room / wide);
    c.font = `800 ${size}px ${ART.FONT}`;
    const textWide = c.measureText(word).width, iconX = onRight ? w - 70 - textWide - 34 : 70;
    const left = onRight ? iconX - 34 : 36, right = onRight ? w - 40 : 70 + 40 + textWide + 22; // a dark band, over a tall pile too
    c.fillStyle = 'rgba(30,14,34,.55)'; c.beginPath(); c.arc(left + 32, 72, 32, Math.PI / 2, Math.PI * 1.5); c.arc(right - 32, 72, 32, -Math.PI / 2, Math.PI / 2); c.fill();
    put(c, iconX, 72, 1.7, 0, d => ART.landmark(d, reached.i));
    ART.words(c, word, onRight ? w - 60 : 70 + 40, 76, size, '#FFE14D', onRight ? 'right' : 'left');
  }
  function flat(c, round, h) {
    {
      const w = WIDE, pile = round.pile, lean = round.lean;
      PLATE_Y = h - 150; // above the caption
      const PILE_ROOM = PLATE_Y - 120, SPILL_ROOM = PLATE_Y * .55;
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
        c.fillStyle = beam; c.beginPath(); c.moveTo(232, PLATE_Y - 208); c.lineTo(w, PLATE_Y - 350); c.lineTo(w, PLATE_Y + 38); c.closePath(); c.fill();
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
        ART.words(c, WORDS.ending.spilled, MIDDLE - way * 300, 230, 96, '#FFE14D'); // under REC, away from the flying dishes
      }

      if (caught) put(c, 160, PLATE_Y - 148, 2.2, 0, cameraman);
    }
  }

  // What ShareCard.makePicture needs. link: the game's address, written on the picture without https://
  // look: the guest the player chose; photo: the 3D picture of the pile, or null
  // name: the player's, beside the game's name at the top
  function options(round, link, look = 'cowok', photo = null, name = '') {
    const spilled = round.endReason === 'toppled', mood = spilled || round.endReason === 'caught' ? 'shock' : 'calm';
    const n = round.pile.length, result = describeRound(round), words = WORDS.picture;
    const score = fillWords(words.score, { score: result.score });
    return {
      fileName: 'piring-kondangan.jpg', header: name ? fillWords(words.by, { game: WORDS.start.name, name }) : WORDS.start.name, title: result.title.replace('Dikit Lagi', 'Dikit\u00a0Lagi'), // not "Dikit / Lagi Padahal"
      // fewer than 2 dishes: no dish line, the score takes its place so that there is no hole
      fact: n >= 2 ? fillWords(words.dishes, { n }) + (standsOut(round) || words.onOnePlate) : score,
      score: n >= 2 ? `${score}. ${words.dare}` : words.dare,
      address: link.replace(/^https?:\/\//, ''), maker: 'Dibuat oleh Adam Mudianto', color: COLORS[round.endReason], drawArt: art(round, photo),
      drawSticker: (c, radius) => { c.scale(radius / 46, radius / 46); ART.face(c, mood, look); },
      stickerSide: spilled && round.lean >= 0 ? 'left' : 'right', // away from where the dishes flew
      drawCode: typeof QR === 'undefined' ? null : (c, x, y, size) => QR.draw(c, x, y, size), scan: words.scan,
    };
  }

  return { options };
})();
