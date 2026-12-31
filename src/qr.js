'use strict';
// The game's address as a QR code, for a phone to scan: on the result picture, and on the start screen of a computer.
// Made once (QR version 2, error correction M, by segno) for https://gaming.men/piring; 1 is a dark module.
// The address does not change, so the code is kept here as it is, and no QR library comes with the page.
const QR = (() => {
  const ADDRESS = 'https://gaming.men/piring';
  const ROWS = [
    '1111111010001010001111111',
    '1000001001100110101000001',
    '1011101010110111001011101',
    '1011101001111100001011101',
    '1011101000100010001011101',
    '1000001011010110101000001',
    '1111111010101010101111111',
    '0000000000110010100000000',
    '1010001100100000100100101',
    '1110100010010011101101011',
    '1111001011110111111001101',
    '0001100100100001110101000',
    '0100111111101000101100001',
    '0011000111000101001100011',
    '1100101110011111000001101',
    '0011110011100011110111000',
    '1111001100111001111110010',
    '0000000010000010100010001',
    '1111111011010010101010001',
    '1000001000011001100010010',
    '1011101001011001111110010',
    '1011101000011100110010110',
    '1011101011011110010111011',
    '1000001001111010101110000',
    '1111111011001000101001001',
  ];
  const QUIET = 2; // modules of white round it, as scanners need
  // Draws it at (x, y), size pixels wide with its white edge.
  function draw(c, x, y, size, dark = '#1c0a1c') {
    const n = ROWS.length, unit = size / (n + QUIET * 2);
    c.fillStyle = '#ffffff'; c.fillRect(x, y, size, size);
    c.fillStyle = dark;
    ROWS.forEach((row, r) => {
      for (let k = 0; k < n; k++) if (row[k] === '1') c.fillRect(x + (k + QUIET) * unit, y + (r + QUIET) * unit, unit + .3, unit + .3);
    });
  }
  return { ADDRESS, ROWS, draw };
})();
if (typeof module !== 'undefined') module.exports = { QR };
