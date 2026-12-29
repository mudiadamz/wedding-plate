'use strict';
// What the result picture shows: the player's whole pile on its plate, alone in warm light, so that who gets it sees food and wants a go.
// The photo is 3D when the round was in 3D, else drawn flat, on the same background and in the same place. share-card.js draws the words.
// Dishes and how a pile rests come from drawings.js, art.js and scene.js; the words from words.js and results.js.
const PiringCard = (() => {
  // where the food may be, as parts of the picture: under the name and the headline, above the dare, with room at the sides
  const FOOD = { top: .262, bottom: .715, side: .1 };
  const MAX_SCALE = 2.7, WANTED_SCALE = 1.5, SQUEEZE = .4; // flat: a tall pile is pressed together, so that its dishes can be told apart

  function put(c, x, y, scale, turn, paint) {
    c.save(); c.translate(x, y); c.rotate(turn); c.scale(scale, scale); paint(c); c.restore();
  }
  const dish = (c, kind, x, y, scale, turn) => put(c, x, y, scale, turn, d => { d.scale(1, FLATTEN[kind] || 1); ART.dishes[kind](d); });

  // Warm light and nothing else. plate: { x, y, wide, high } where it stands, for its soft shadow.
  function backdrop(c, w, h, plate) {
    const light = c.createRadialGradient(w / 2, h * .46, 0, w / 2, h * .46, h * .72);
    light.addColorStop(0, '#fff0cf'); light.addColorStop(.45, '#ffdda3'); light.addColorStop(1, '#f9b868');
    c.fillStyle = light; c.fillRect(0, 0, w, h);
    c.save(); c.translate(plate.x, plate.y); c.scale(plate.wide, plate.high);
    const shadow = c.createRadialGradient(0, 0, .3, 0, 0, 1);
    shadow.addColorStop(0, 'rgba(158, 76, 14, .4)'); shadow.addColorStop(.65, 'rgba(158, 76, 14, .22)'); shadow.addColorStop(1, 'rgba(158, 76, 14, 0)');
    c.fillStyle = shadow; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
  }

  function flat(c, round, w, h) {
    const pile = round.pile, lean = round.lean, way = lean >= 0 ? 1 : -1, spilled = round.endReason === 'toppled'; // way: where it fell
    const plateY = h * FOOD.bottom - 40, room = plateY - h * FOOD.top - 50, middle = w / 2;
    // after a spill the lower half stays, leaning hard, and the rest is in the air above it; a single dish does not stay
    const stays = !spilled ? pile.length : pile.length < 2 ? 0 : Math.ceil(pile.length * .45);
    const tall = (stays < pile.length ? pile[stays].bottom : round.height) + 40, space = spilled ? room * .62 : room;
    const press = Math.max(SQUEEZE, Math.min(1, space / (tall * WANTED_SCALE)));
    const scale = Math.min(MAX_SCALE, space / (tall * press)), rise = scale * press; // rise: pixels up per unit of height
    const xs = settledPile(pile), plateScale = Math.max(1.5, Math.min(2.4, scale * 1.15));
    backdrop(c, w, h, { x: middle, y: plateY + 14 * plateScale, wide: 130 * plateScale, high: 26 * plateScale });
    put(c, middle, plateY, plateScale, 0, ART.plate);
    pile.slice(0, stays).forEach((item, i) => {
      const bend = spilled ? way * .0011 * item.bottom * item.bottom * (110 / Math.max(110, tall - 40)) : lean * 30 * (item.bottom / tall);
      dish(c, item.kind, middle + (xs[i] + bend) * scale, plateY - item.bottom * rise, scale, item.tilt + (spilled ? way * .16 : lean * .2));
    });
    const from = stays ? pile[stays - 1].bottom * rise : 0;
    pile.slice(stays).slice(-9).forEach((item, k, all) => {
      const t = (k + 1) / all.length, y = plateY - from - 40 - 150 * Math.sin(t * 2.4) + 190 * t * t;
      dish(c, item.kind, middle + way * (55 + 330 * t), Math.min(plateY - 70, y), Math.max(1.15, Math.min(2, scale)), way * (.5 + 2.1 * t));
    });
  }

  // What ShareCard.makePicture needs. link: the game's address, written on the picture without https://
  // look: the guest the player chose; photo: the 3D picture of the pile, or null; name: the player's
  function options(round, link, look = 'cowok', photo = null, name = '') {
    const words = WORDS.picture, reached = reachedLine(round), { title, score } = describeRound(round), isEmpty = round.pile.length < 2;
    return {
      fileName: 'piring-kondangan.jpg', name: name || WORDS.start.name,
      headline: reached ? reached.word : title, // one of the two: how high it came needs no explaining to a friend
      dare: isEmpty ? words.dareEmpty : words.dare, score: isEmpty ? words.scoreEmpty : fillWords(words.score, { score }),
      address: link.replace(/^https?:\/\//, ''),
      drawArt: (c, w, h) => { if (photo) c.drawImage(photo, 0, 0, w, h); else flat(c, round, w, h); },
      drawFace: (c, radius) => { c.scale(radius / 46, radius / 46); ART.face(c, 'calm', look); },
      drawCode: typeof QR === 'undefined' ? null : (c, x, y, size) => QR.draw(c, x, y, size),
    };
  }

  return { options, backdrop, FOOD };
})();
