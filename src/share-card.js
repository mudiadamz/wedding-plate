'use strict';
// The result picture (1080x1350) and its way to the group. No words of its own: card-art.js passes them in.
// It looks like a food photo someone posted: the photo fills the picture, warm, the food large in the middle; on top the
// player as on a post (face, name, how high the plate came), at the bottom the title, the dishes, the score and the dare.
const ShareCard = (() => {
  const CARD = { width: 1080, height: 1350 };
  const PHOTO = { x: 0, y: 0, width: 1080, height: 1350 }; // drawArt paints the whole picture
  const PROFILE = { x: 64, y: 168, radius: 50 }; // the player's face, name and place, as on a post; under the edge a chat may cut
  const TEXT_WIDTH = 960;
  const TITLE = { size: 100, one: [912], two: [858, 958] }; // the middle of each line
  const FONT_NAME = 'Plus Jakarta Sans'; // from styles.css, in its heaviest weight
  const FONT = `"${FONT_NAME}", "Arial Black", sans-serif`;
  const COLORS = { dark: '#2b1a38', white: '#ffffff', cream: '#fff6e3', lemon: '#fff07a', gold: '#f6c453', goldDeep: '#c98a1d', maker: '#e8d9f2' };
  // the deep colour of each card behind its own colour, as the evening behind a tent
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');

  // Finds the letter size, and with maxLines 2 the way to break the text that allows the largest letters.
  function fitText(ctx, text, { width, maxSize, maxLines = 1 }) {
    const words = String(text).trim().split(/[^\S\u00a0]+/); // any space but the no-break one, which keeps two words on one line
    const choices = [[words.join(' ')]];
    if (maxLines === 2) for (let i = 1; i < words.length; i++) choices.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
    ctx.font = `800 100px ${FONT}`;
    let best = null;
    for (const lines of choices) {
      const size = Math.min(maxSize, 100 * width / Math.max(1, ...lines.map(line => ctx.measureText(line).width)));
      if (!best || size > best.size) best = { lines, size };
    }
    return best;
  }
  function drawLine(ctx, line, y, size, color, outline = 0, x = CARD.width / 2) { // y: the middle of the capitals
    ctx.save();
    ctx.font = `800 ${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    if (outline) { ctx.lineWidth = outline; ctx.strokeStyle = COLORS.dark; ctx.strokeText(line, x, y + size * .35); }
    ctx.fillStyle = color;
    ctx.fillText(line, x, y + size * .35);
    ctx.restore();
  }
  function drawText(ctx, text, y, maxSize, color, width = TEXT_WIDTH) {
    const { lines: [line], size } = fitText(ctx, text, { width, maxSize });
    drawLine(ctx, line, y, size, color);
    return size;
  }
  function drawTextAt(ctx, text, y, maxSize, color, width, x) {
    const { lines: [line], size } = fitText(ctx, text, { width, maxSize });
    drawLine(ctx, line, y, size, color, 0, x);
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  // The photo over the whole picture, graded as a food photo is: warmer, a little richer, the corners darker; dark at the top
  // and the bottom where the words stand. Without a photo (it failed), the colour of how the round ended.
  function drawPhoto(ctx, drawArt, color) {
    const { width, height } = PHOTO;
    const glow = ctx.createRadialGradient(540, 620, 80, 540, 620, 900);
    glow.addColorStop(0, color); glow.addColorStop(1, shade(color, .3));
    ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
    ctx.save(); try { drawArt(ctx, { x: 0, y: 0, width, height }); } finally { ctx.restore(); }
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255, 170, 80, .45)'; ctx.fillRect(0, 0, width, height); // warm
    ctx.globalCompositeOperation = 'source-over';
    const corners = ctx.createRadialGradient(540, 560, 380, 540, 620, 900);
    corners.addColorStop(0, 'rgba(18, 6, 14, 0)'); corners.addColorStop(1, 'rgba(18, 6, 14, .5)');
    ctx.fillStyle = corners; ctx.fillRect(0, 0, width, height);
    const top = ctx.createLinearGradient(0, 0, 0, 300);
    top.addColorStop(0, 'rgba(18, 6, 14, .72)'); top.addColorStop(1, 'rgba(18, 6, 14, 0)');
    ctx.fillStyle = top; ctx.fillRect(0, 0, width, 300);
    const bottom = ctx.createLinearGradient(0, 720, 0, height);
    bottom.addColorStop(0, 'rgba(18, 6, 14, 0)'); bottom.addColorStop(.35, 'rgba(18, 6, 14, .62)'); bottom.addColorStop(1, 'rgba(18, 6, 14, .9)');
    ctx.fillStyle = bottom; ctx.fillRect(0, 720, width, height - 720);
    ctx.restore();
  }
  // The player as on a post: their face in a ring, their name, and under it how high the plate came, with its picture.
  function drawProfile(ctx, paintFace, header, place, paintPlace) {
    const { x, y, radius } = PROFILE, cx = x + radius;
    ctx.save();
    const ring = ctx.createLinearGradient(cx - radius, y - radius, cx + radius, y + radius);
    ring.addColorStop(0, '#ffd36b'); ring.addColorStop(.5, '#ff6f61'); ring.addColorStop(1, '#c13584');
    ctx.beginPath(); ctx.arc(cx, y, radius + 8, 0, Math.PI * 2); ctx.fillStyle = ring; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, y, radius + 3, 0, Math.PI * 2); ctx.fillStyle = COLORS.white; ctx.fill();
    if (paintFace) { ctx.save(); ctx.translate(cx, y); try { paintFace(ctx, radius); } finally { ctx.restore(); } }
    ctx.restore();
    const left = cx + radius + 26, room = CARD.width - left - 64;
    const name = fitText(ctx, header, { width: room, maxSize: 44 });
    drawLeft(ctx, name.lines[0], place ? y - 22 : y, name.size, COLORS.white);
    if (place) {
      if (paintPlace) { ctx.save(); ctx.translate(left + 18, y + 26); ctx.scale(1.25, 1.25); paintPlace(ctx); ctx.restore(); }
      const where = fitText(ctx, place, { width: room - 48, maxSize: 34 });
      drawLeft(ctx, where.lines[0], y + 26, where.size, COLORS.gold, paintPlace ? left + 46 : left);
    }
  }
  function drawLeft(ctx, line, y, size, color, x = PROFILE.x + PROFILE.radius * 2 + 26) {
    ctx.save(); ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.shadowColor = 'rgba(0, 0, 0, .5)'; ctx.shadowBlur = 12; ctx.fillStyle = color; ctx.fillText(line, x, y + size * .35); ctx.restore();
  }
  function drawDare(ctx, score, y, x = 540, most = 980) { // the score and the dare on a gold ribbon
    const { lines: [line], size } = fitText(ctx, score, { width: most - 120, maxSize: 56 });
    ctx.font = `800 ${size}px ${FONT}`;
    const w = Math.min(most, (ctx.measureText(line).width || 600) + 110), h = 92;
    const ribbon = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    ribbon.addColorStop(0, '#ffe27a'); ribbon.addColorStop(1, COLORS.gold);
    ctx.save(); ctx.shadowColor = 'rgba(20, 6, 18, .4)'; ctx.shadowOffsetY = 8; ctx.shadowBlur = 0;
    ctx.fillStyle = ribbon; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 5; ctx.strokeStyle = COLORS.dark; roundRect(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.stroke();
    drawLine(ctx, line, y, size, COLORS.dark, 0, x);
  }
  // The QR code on a white card at the bottom right, under the sticker, with what to do with it.
  const CODE = { x: 836, y: 1086, width: 176, code: 156, label: 26 };
  function drawCode(ctx, paint, label) {
    const { x, y, width, code } = CODE, height = width + CODE.label + 10;
    ctx.save(); ctx.shadowColor = 'rgba(20, 6, 18, .45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
    ctx.fillStyle = COLORS.white; roundRect(ctx, x, y, width, height, 18); ctx.fill();
    ctx.restore();
    paint(ctx, x + (width - code) / 2, y + (width - code) / 2, code);
    drawLine(ctx, label, y + width + 2, CODE.label * .8, COLORS.dark, 0, x + width / 2);
  }
  const BESIDE_CODE = { x: 436, width: 740 }; // the words at the bottom, moved left of the code

  // What matters stays between y 135 and 1215: a chat may cut off the top and the bottom.
  function drawCard(ctx, { header, place, drawPlace, title, fact, score, address, maker, color, drawArt, drawSticker: paintSticker, drawCode: paintCode, scan }) {
    drawPhoto(ctx, drawArt, color || '#7a3a5a');
    drawProfile(ctx, paintSticker, header, place, drawPlace);
    const { lines, size } = fitText(ctx, title.toUpperCase(), { width: TEXT_WIDTH, maxSize: TITLE.size, maxLines: 2 });
    const middles = lines.length === 2 ? TITLE.two : TITLE.one;
    ctx.save(); ctx.shadowColor = 'rgba(10, 2, 10, .6)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; // clean letters on a soft shadow
    lines.forEach((line, i) => drawLine(ctx, line, middles[i], size, i || lines.length === 1 ? COLORS.gold : COLORS.white));
    ctx.restore();
    const x = paintCode ? BESIDE_CODE.x : 540, wide = paintCode ? BESIDE_CODE.width : TEXT_WIDTH;
    drawTextAt(ctx, fact, 1036, 50, COLORS.white, wide, x); // the dishes, as the caption of the photo
    drawDare(ctx, score, 1128, x, paintCode ? BESIDE_CODE.width : 980);
    drawTextAt(ctx, address, 1210, 50, COLORS.white, wide, x);
    if (maker) drawTextAt(ctx, maker, 1274, 34, COLORS.maker, wide, x); // may be cut off by a chat: nothing else depends on it
    if (paintCode) drawCode(ctx, paintCode, scan || 'SCAN');
  }

  async function makePicture(options) {
    try { await document.fonts.load(`800 100px "${FONT_NAME}"`); } catch { /* drawn in another font */ }
    const canvas = document.createElement('canvas');
    canvas.width = CARD.width; canvas.height = CARD.height;
    drawCard(canvas.getContext('2d'), options);
    // JPEG: a third of the size of a PNG, and made in half the time on a slow phone; a chat makes it a JPEG anyway.
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .92));
    if (!blob) throw new Error('the browser could not make the picture');
    return new File([blob], options.fileName, { type: 'image/jpeg' });
  }

  // An iPad says it is a Mac, but no Mac has a touch screen.
  const isAppleMobile = nav => /iPhone|iPad|iPod/.test(nav.userAgent || '') || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1);
  function canShareFile(nav, file) {
    try { return Boolean(nav.share && nav.canShare && nav.canShare({ files: [file] })); } catch { return false; }
  }

  // Returns a function for the tap. It calls navigator.share before anything can wait: browsers only allow it inside the tap.
  // iPhone and iPad drop the picture when text comes with it (https://bugs.webkit.org/show_bug.cgi?id=251500): there the text is copied.
  // Its answer: 'shared', 'cancelled' (say nothing), 'busy' (the menu is still open), or 'failed' (no picture can go from here).
  function createSender({ file, text, nav, copy, onTextCopied }) {
    let isOpen = false;
    return async function send() {
      if (isOpen) return 'busy';
      if (!canShareFile(nav, file)) return 'failed';
      isOpen = true;
      const isApple = isAppleMobile(nav);
      let isSent = true; // until the menu says otherwise: a slow copy must not speak after it
      if (isApple) copy(text).then(isCopied => { if (isCopied && isSent) onTextCopied(); }, () => {});
      try {
        await nav.share(isApple ? { files: [file] } : { files: [file], text }); // no url and no title: the link would show twice
        return 'shared';
      } catch (error) {
        isSent = false;
        return error?.name === 'AbortError' ? 'cancelled' : 'failed';
      } finally { isOpen = false; }
    };
  }

  return { fitText, makePicture, createSender, PHOTO };
})();
if (typeof module !== 'undefined') module.exports = { ShareCard };
