# Piring Kondangan: rules for AI

Design: GDD.md. Decisions and why: NOTES.md. Plan: ROADMAP.md. Tests before a commit: `npm test` only; the browser checks
(`tests/*_check.py`) run only when Adam asks. A push to main is live at once.

## Nothing twice on a screen (Adam, 29 Dec 2026)

- A screen never shows the same picture, control or piece of information twice: no second avatar, name, score, dot or button.
- Before adding a UI element, list what that screen already shows in every state, also what is drawn on the canvas and in 3D behind
  it. If the new element shows the same, replace or remove the old one in the same commit.
- A hint shows the action (a finger, a dish), never the player's guest.
- Few things on a screen, icons instead of words where they are understood.
- `tests/once.test.js` guards this. Add a case there when a screen gets a new picture or text.
