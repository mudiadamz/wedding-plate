'use strict';
// The result picture (1080x1350) and its way to the group. No words of its own: card-art.js passes them in.
const ShareCard = (() => {
  const CARD = { width: 1080, height: 1350 };
  // The photo, set a little askew like a print, with the guest stuck on its corner. drawArt paints inside it.
  const PHOTO = { x: 150, y: 330, width: 780, height: 650, border: 16, turn: -.02 };
  const CAPTION = { fromBottom: 56, width: 480, size: 58, outline: 14, shift: 46 }; // the dishes, as the subtitle of the video, clear of the sticker
  const STICKER = { y: 966, radius: 90, left: 168, right: 912 };
  const TEXT_WIDTH = 960;
  const TITLE = { size: 110, outline: 26, one: [196], two: [146, 254] }; // the middle of each line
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

  // The colour of how the round ended, deepening outwards, with kawung batik over it and a gold border, as on an invitation.
  function drawBackground(ctx, color) {
    const glow = ctx.createRadialGradient(540, 620, 80, 540, 620, 900);
    glow.addColorStop(0, color); glow.addColorStop(.55, shade(color, .62)); glow.addColorStop(1, shade(color, .3));
    ctx.fillStyle = glow; ctx.fillRect(0, 0, CARD.width, CARD.height);
    ctx.save(); ctx.globalAlpha = .09; ctx.fillStyle = COLORS.white;
    for (let row = 0; row < 17; row++) for (let col = 0; col < 13; col++) { // kawung: four petals round a point
      const x = col * 90 + (row % 2) * 45, y = row * 84;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.ellipse(x + 17 * Math.cos(i * Math.PI / 2), y + 17 * Math.sin(i * Math.PI / 2), 15, 8, i * Math.PI / 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 5; roundRect(ctx, 24, 24, CARD.width - 48, CARD.height - 48, 34); ctx.stroke();
    ctx.lineWidth = 2; roundRect(ctx, 38, 38, CARD.width - 76, CARD.height - 76, 26); ctx.stroke();
    for (const [x, y] of [[38, 38], [CARD.width - 38, 38], [38, CARD.height - 38], [CARD.width - 38, CARD.height - 38]]) diamond(ctx, x, y, 14);
  }
  function diamond(ctx, x, y, r) {
    ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * .7, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .7, y); ctx.closePath();
    ctx.fillStyle = COLORS.gold; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = COLORS.dark; ctx.stroke();
  }
  function drawHeader(ctx, header) { // the game's name between two gold flourishes
    ctx.font = `800 46px ${FONT}`;
    const half = Math.min(300, ctx.measureText(header).width / 2 || 190) + 34;
    for (const side of [-1, 1]) {
      ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(540 + side * half, 66); ctx.lineTo(540 + side * (half + 110), 66); ctx.stroke();
      diamond(ctx, 540 + side * (half + 124), 66, 11);
    }
    drawLine(ctx, header, 66, 46, COLORS.gold);
  }
  function drawPhoto(ctx, drawArt, caption, stickerSide) {
    const { x, y, width, height, border, turn } = PHOTO;
    ctx.save();
    ctx.translate(x + width / 2, y + height / 2); ctx.rotate(turn); ctx.translate(-width / 2, -height / 2);
    ctx.save(); ctx.shadowColor = 'rgba(20, 6, 18, .45)'; ctx.shadowBlur = 34; ctx.shadowOffsetY = 14;
    ctx.fillStyle = COLORS.cream; roundRect(ctx, -border, -border, width + border * 2, height + border * 2, 18); ctx.fill();
    ctx.restore();
    ctx.save(); roundRect(ctx, 0, 0, width, height, 8); ctx.clip();
    try { drawArt(ctx, { x: 0, y: 0, width, height }); } finally { ctx.restore(); }
    const band = ctx.createLinearGradient(0, height - 150, 0, height);
    band.addColorStop(0, 'rgba(20, 6, 18, 0)'); band.addColorStop(1, 'rgba(20, 6, 18, .55)');
    ctx.fillStyle = band; ctx.fillRect(0, height - 150, width, 150);
    const { lines: [line], size } = fitText(ctx, caption, { width: CAPTION.width, maxSize: CAPTION.size });
    const middle = width / 2 + (stickerSide === 'left' ? CAPTION.shift : stickerSide ? -CAPTION.shift : 0);
    drawLine(ctx, line, height - CAPTION.fromBottom, size, COLORS.white, CAPTION.outline * size / CAPTION.size, middle);
    ctx.restore();
  }
  function drawSticker(ctx, paint, side) { // the guest, cut out with a white edge
    const x = STICKER[side] || STICKER.right, y = STICKER.y, r = STICKER.radius;
    ctx.save(); ctx.translate(x, y); ctx.rotate(side === 'left' ? -.12 : .12);
    ctx.save(); ctx.shadowColor = 'rgba(20, 6, 18, .5)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 10;
    ctx.beginPath(); ctx.arc(0, 0, r + 14, 0, Math.PI * 2); ctx.fillStyle = COLORS.white; ctx.fill();
    ctx.restore();
    try { paint(ctx, r); } finally { ctx.restore(); }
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
  function drawCard(ctx, { header, title, fact, score, address, maker, color, drawArt, drawSticker: paintSticker, stickerSide = 'right', drawCode: paintCode, scan }) {
    drawBackground(ctx, color);
    drawPhoto(ctx, drawArt, fact, paintSticker ? stickerSide : null);
    if (paintSticker) drawSticker(ctx, paintSticker, stickerSide);
    drawHeader(ctx, header);
    const { lines, size } = fitText(ctx, title.toUpperCase(), { width: TEXT_WIDTH, maxSize: TITLE.size, maxLines: 2 });
    const middles = lines.length === 2 ? TITLE.two : TITLE.one;
    ctx.save(); ctx.shadowColor = 'rgba(10, 2, 10, .55)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6; // clean letters on a soft shadow, no sticker outline
    lines.forEach((line, i) => drawLine(ctx, line, middles[i], size, i ? COLORS.gold : COLORS.white));
    ctx.restore();
    const x = paintCode ? BESIDE_CODE.x : 540, wide = paintCode ? BESIDE_CODE.width : TEXT_WIDTH;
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
