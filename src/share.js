'use strict';
// Sending the result: the phone's own share menu, else WhatsApp. Nothing is sent by the page itself.
const GAME_LINK = 'https://gaming.men/piring'; // its page there, with the button that opens the game; an invitation, after a #, goes on into the game by itself

// beforeLeaving is called when WhatsApp is about to open, maybe in the game's own window.
async function shareMessage(message, beforeLeaving) {
  if (navigator.share) {
    try { await navigator.share({ text: message }); return; } catch (error) {
      if (error.name === 'AbortError') return; // the player changed their mind
    }
  }
  const address = `https://wa.me/?text=${encodeURIComponent(message)}`;
  beforeLeaving();
  if (!window.open(address, '_blank')) location.href = address; // blocked in some apps' own browsers
}

async function copyText(value) {
  try { await navigator.clipboard.writeText(value); return true; } catch { /* old browser, or not allowed: the old way */ }
  const field = document.createElement('textarea');
  field.value = value; field.readOnly = true; field.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  document.body.append(field); field.select();
  try { return document.execCommand('copy'); } catch { return false; } finally { field.remove(); }
}
