'use strict';
// The result picture (1080x1350) and its way to the group. No words of its own: card-art.js passes them in.
const ShareCard = (() => {
  const CARD = { width: 1080, height: 1350 };
  const FRAME = { x: 0, y: 390, width: 1080, height: 525 }; // drawArt paints here
  const TEXT_WIDTH = 960;
  const TITLE = { size: 136, outline: 30, one: [263], two: [200, 326] }; // the middle of each line
  const FONT_NAME = 'Lilita One'; // from styles.css
  const FONT = `"${FONT_NAME}", "Arial Black", sans-serif`;
  const COLORS = { dark: '#2b1a38', ray: 'rgba(255,255,255,.28)', white: '#ffffff', lemon: '#fff07a', yellow: '#ffd23f', maker: '#cbb8dc' };

  // Finds the letter size, and with maxLines 2 the way to break the text that allows the largest letters.
  function fitText(ctx, text, { width, maxSize, maxLines = 1 }) {
    const words = String(text).trim().split(/[^\S\u00a0]+/); // any space but the no-break one, which keeps two words on one line
    const choices = [[words.join(' ')]];
    if (maxLines === 2) for (let i = 1; i < words.length; i++) choices.push([words.slice(0, i).join(' '), words.slice(i).join(' ')]);
    ctx.font = `100px ${FONT}`;
    let best = null;
    for (const lines of choices) {
      const size = Math.min(maxSize, 100 * width / Math.max(1, ...lines.map(line => ctx.measureText(line).width)));
      if (!best || size > best.size) best = { lines, size };
    }
    return best;
  }
  function drawLine(ctx, line, y, size, color, outline = 0) { // y: the middle of the capitals
    ctx.save();
    ctx.font = `${size}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    if (outline) { ctx.lineWidth = outline; ctx.strokeStyle = COLORS.dark; ctx.strokeText(line, CARD.width / 2, y + size * .35); }
    ctx.fillStyle = color;
    ctx.fillText(line, CARD.width / 2, y + size * .35);
    ctx.restore();
  }
  function drawText(ctx, text, y, maxSize, color) {
    const { lines: [line], size } = fitText(ctx, text, { width: TEXT_WIDTH, maxSize });
    drawLine(ctx, line, y, size, color);
  }

  function drawBackground(ctx, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, CARD.width, CARD.height);
    ctx.fillStyle = COLORS.ray;
    const rays = 16, length = CARD.width + CARD.height, x = FRAME.x + FRAME.width / 2, y = FRAME.y + FRAME.height / 2;
    for (let i = 0; i < rays; i++) {
      const from = i * 2 * Math.PI / rays, to = from + Math.PI / rays;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length * Math.cos(from), y + length * Math.sin(from));
      ctx.lineTo(x + length * Math.cos(to), y + length * Math.sin(to));
      ctx.fill();
    }
  }
  // What matters stays between y 135 and 1215: a chat may cut off the top and the bottom.
  function drawCard(ctx, { header, title, fact, score, address, maker, color, drawArt }) {
    drawBackground(ctx, color);
    ctx.save();
    ctx.beginPath(); ctx.rect(FRAME.x, FRAME.y, FRAME.width, FRAME.height); ctx.clip();
    try { drawArt(ctx, { ...FRAME }); } finally { ctx.restore(); }
    drawText(ctx, header, 78, 46, COLORS.dark);
    const { lines, size } = fitText(ctx, title.toUpperCase(), { width: TEXT_WIDTH, maxSize: TITLE.size, maxLines: 2 });
    const middles = lines.length === 2 ? TITLE.two : TITLE.one;
    lines.forEach((line, i) => drawLine(ctx, line, middles[i], size, i ? COLORS.lemon : COLORS.white, TITLE.outline * size / TITLE.size));
    ctx.fillStyle = COLORS.dark;
    ctx.fillRect(0, FRAME.y + FRAME.height, CARD.width, CARD.height);
    drawText(ctx, fact, 985, 88, COLORS.white);
    drawText(ctx, score, 1085, 66, COLORS.yellow);
    drawText(ctx, address, 1175, 54, COLORS.white);
    if (maker) drawText(ctx, maker, 1268, 40, COLORS.maker); // may be cut off by a chat: nothing else depends on it
  }

  async function makePicture(options) {
    try { await document.fonts.load(`100px "${FONT_NAME}"`); } catch { /* drawn in another font */ }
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

  return { fitText, makePicture, createSender };
})();
if (typeof module !== 'undefined') module.exports = { ShareCard };
