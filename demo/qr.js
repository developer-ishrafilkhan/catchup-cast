import qrcode from './vendor/qrcode.mjs';

/** Draw `text` as a QR code filling a square canvas. Returns the module count. */
export function drawQr(canvas, text, mode = 'Alphanumeric') {
  const qr = qrcode(0, 'M');
  qr.addData(text, mode);
  qr.make();
  const n = qr.getModuleCount();
  const quiet = 3;
  const size = canvas.width;
  const cell = Math.floor(size / (n + 2 * quiet));
  const off = Math.floor((size - cell * n) / 2);
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  g.fillStyle = '#1f2a44';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(off + c * cell, off + r * cell, cell, cell);
  return n;
}
