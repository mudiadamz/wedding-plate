'use strict';
// The result picture (1080x1350) and its way to the group. No words of its own: card-art.js passes them in.
// One thing to look at: the food, with nothing written over it. Above it who made it and how high it came, below it the dare, the address
// and its QR code. Nothing else: it is read at 270 pixels wide in a chat.
const ShareCard = (() => {
  const CARD = { width: 1080, height: 1350 };
  // What matters stays between y 135 and 1215: a chat may cut off the top and the bottom.
  const PROFILE = { y: 184, radius: 46, gap: 22, size: 50 }, HEADLINE = { y: 292, size: 88 };
  const CODE = { x: 790, y: 981, size: 226 }, LEFT = 64, GAP = 40; // the QR code, and the words beside it
  const FONT_NAME = 'Plus Jakarta Sans'; // from styles.css, in its heaviest weight
  const FONT = `"${FONT_NAME}", "Arial Black", sans-serif`;
  const COLORS = { ink: '#3a1a22', red: '#b3261f', back: '#ffdda3' };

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
  function drawLine(ctx, text, { x, y, size, width, color, align = 'left' }) { // on one line; y: the middle of the capitals
    const { lines: [line], size: fits } = fitText(ctx, text, { width, maxSize: size });
    ctx.font = `800 ${fits}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
    ctx.fillText(line, x, y + fits * .35);
  }
  // Who made it: the face and the name, in the middle together.
  function drawProfile(ctx, name, drawFace) {
    const { y, radius, gap, size } = PROFILE, face = radius * 2 + gap, most = CARD.width - LEFT * 2 - face;
    const { size: fits, lines: [line] } = fitText(ctx, name, { width: most, maxSize: size });
    ctx.font = `800 ${fits}px ${FONT}`;
    const left = (CARD.width - face - Math.min(most, ctx.measureText(line).width)) / 2;
    ctx.save(); ctx.translate(left + radius, y); try { drawFace(ctx, radius); } finally { ctx.restore(); }
    drawLine(ctx, line, { x: left + face, y, size: fits, width: most, color: COLORS.ink });
  }
  function drawCard(ctx, { name, headline, dare, score, address, drawArt, drawFace, drawCode }) {
    ctx.fillStyle = COLORS.back; ctx.fillRect(0, 0, CARD.width, CARD.height);
    ctx.save(); try { drawArt(ctx, CARD.width, CARD.height); } finally { ctx.restore(); }
    drawProfile(ctx, name, drawFace);
    drawLine(ctx, headline, { x: CARD.width / 2, ...HEADLINE, width: CARD.width - LEFT * 2, color: COLORS.ink, align: 'center' });
    const at = drawCode ? { x: LEFT, width: CODE.x - LEFT - GAP } : { x: CARD.width / 2, width: CARD.width - LEFT * 2, align: 'center' };
    drawLine(ctx, dare, { ...at, y: 1004, size: 60, color: COLORS.ink });
    drawLine(ctx, score, { ...at, y: 1092, size: 112, color: COLORS.red });
    drawLine(ctx, address, { ...at, y: 1186, size: 52, color: COLORS.ink });
    if (drawCode) { // its white edge is part of it: a scanner needs it
      ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(CODE.x, CODE.y, CODE.size, CODE.size, 20) : ctx.rect(CODE.x, CODE.y, CODE.size, CODE.size); ctx.clip();
      drawCode(ctx, CODE.x, CODE.y, CODE.size); ctx.restore();
    }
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

  return { fitText, makePicture, createSender, CARD };
})();
if (typeof module !== 'undefined') module.exports = { ShareCard };
