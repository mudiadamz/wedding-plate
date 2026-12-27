'use strict';
// The game's address as a QR code, for a phone to scan: on the result picture, and on the start screen of a computer.
// Made once (QR version 2, error correction M, by segno) for https://piring.admuiux.com; 1 is a dark module.
// The address does not change, so the code is kept here as it is, and no QR library comes with the page.
const QR = (() => {
  const ADDRESS = 'https://piring.admuiux.com';
  const ROWS = [
    '1111111011101100101111111',
    '1000001011010000001000001',
    '1011101000110110001011101',
    '1011101010001111001011101',
    '1011101000011001101011101',
    '1000001001100110001000001',
    '1111111010101010101111111',
    '0000000010101000000000000',
    '1011011101100010101001011',
    '1010100010110100100100010',
    '1111001101001010011010000',
    '1001010100001111010101100',
    '1101001000101110011110111',
    '0100010001010001001110001',
    '0100011110001110000010110',
    '1010110111000010100110001',
    '0001011110100100111111111',
    '0000000011111010100010101',
    '1111111010100000101010111',
    '1000001010001011100010011',
    '1011101000010000111111001',
    '1011101010110101111011111',
    '1011101010111101111010110',
    '1000001001010100001010100',
    '1111111011001110011111111',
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
