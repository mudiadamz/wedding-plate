'use strict';
// The two hints of the start screen, one at a time: they slide by themselves, or by a swipe or a tap on a dot. Nothing here starts a round.
const Hints = (() => {
  const SECONDS = 3.5, SWIPE_PIXELS = 24;
  const part = id => document.getElementById(id);
  const isCalm = () => !!window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let at = 0, timer = null, from = null; // from: { id, x } of the finger on the hints

  function show(index) {
    const dots = [...part('hint-dots').children];
    at = (index + dots.length) % dots.length;
    part('hint-track').style.transform = `translateX(${-100 * at}%)`;
    dots.forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === at)));
    clearInterval(timer); // moved by hand: a whole turn to read it
    timer = setInterval(turn, SECONDS * 1000);
  }
  function turn() { // by itself: only while it is seen, no finger is on it, and motion is welcome
    if (part('start').hidden || document.visibilityState === 'hidden' || from || isCalm()) return;
    show(at + 1);
  }
  function start() {
    const hints = part('hints');
    [...part('hint-dots').children].forEach((dot, i) => dot.addEventListener('click', () => show(i)));
    hints.addEventListener('pointerdown', event => { from = { id: event.pointerId, x: event.clientX }; hints.setPointerCapture(event.pointerId); });
    hints.addEventListener('pointerup', event => {
      if (!from || from.id !== event.pointerId) return;
      const moved = event.clientX - from.x; from = null;
      if (Math.abs(moved) >= SWIPE_PIXELS) show(at + (moved < 0 ? 1 : -1));
    });
    hints.addEventListener('pointercancel', () => { from = null; });
    show(0);
  }
  return { start, SECONDS };
})();
