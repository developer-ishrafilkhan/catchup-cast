import { Receiver } from '../src/index.js';

const KEY = 'catchup-cast-demo-copy';
const $ = (id) => document.getElementById(id);
const dec = new TextDecoder();

function loadCopy() {
  try { return JSON.parse(localStorage.getItem(KEY)) ?? []; } catch { return []; }
}
function saveCopy(values) {
  try { localStorage.setItem(KEY, JSON.stringify(values)); } catch { /* storage full or blocked */ }
}

let rx = new Receiver(loadCopy());
let lastId = null;
let startedAt = null;
let framesThisUpdate = 0;
let saved = true;

function render() {
  const s = rx.status();
  $('have').textContent = `This phone has ${rx.estimate.size} lines`;
  const got = rx.added.length + rx.removed.length;
  const rem = rx.estimateRemaining();
  let pct = 0;
  if (rx.done) pct = 100;
  else if (rem != null) pct = Math.min(97, Math.round((100 * got) / Math.max(1, got + rem)));
  $('bar').style.width = pct + '%';
  $('card').classList.toggle('done', rx.done);
  if (!s.target && s.target !== 0) {
    $('state').textContent = 'Waiting for the broadcast';
  } else if (rx.done) {
    const secs = startedAt ? ((performance.now() - startedAt) / 1000).toFixed(1) : '0';
    $('state').textContent = `Up to date: ${got} lines fixed in ${framesThisUpdate} frames (${secs} s)`;
  } else {
    $('state').textContent = `Catching up: about ${Math.round(rem ?? 0)} lines to go`;
  }
  $('stat').innerHTML = `Frames read <b>${s.framesSeen}</b>, unreadable <b>${s.framesRejected}</b>`;
  const items = [
    ...rx.added.slice(-30).map((it) => ['added', dec.decode(it.bytes)]),
    ...rx.removed.slice(-30).map((it) => ['removed', dec.decode(it.bytes)]),
  ];
  const ul = $('changes');
  ul.innerHTML = '';
  if (!items.length) ul.innerHTML = '<li>Nothing yet.</li>';
  for (const [kind, text] of items.slice(-40)) {
    const li = document.createElement('li');
    li.className = kind;
    li.textContent = text;
    ul.appendChild(li);
  }
}

function onText(text) {
  if (!text || text.startsWith('http')) return;
  const before = rx.id;
  rx.push(text);
  if (rx.id !== before && rx.id !== lastId) {
    // a new version of the list: count this update from here
    lastId = rx.id;
    startedAt = performance.now();
    framesThisUpdate = 0;
    rx.added = [];
    rx.removed = [];
    saved = false;
  }
  framesThisUpdate++;
  if (rx.done && !saved) { saveCopy(rx.values()); saved = true; }
  render();
}

// ---- camera + QR scanning ------------------------------------------------------
const video = $('video');
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
let detector = null;
let lastText = '';

async function start() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    video.srcObject = stream;
    await video.play();
  } catch (e) {
    $('camNote').textContent = `Camera unavailable (${e.name}). Use a phone browser over https, and allow camera access.`;
    return;
  }
  if ('BarcodeDetector' in window) {
    try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { detector = null; }
  }
  $('camNote').textContent = detector ? 'Scanning with the built-in detector.' : 'Scanning with jsQR.';
  $('startBtn').disabled = true;
  loop();
}

async function scanOnce() {
  if (video.readyState < 2) return null;
  if (detector) {
    const codes = await detector.detect(video);
    return codes[0]?.rawValue ?? null;
  }
  const w = 720;
  const h = Math.round((video.videoHeight / video.videoWidth) * w) || 540;
  canvas.width = w; canvas.height = h;
  ctx.drawImage(video, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const code = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
  return code?.data ?? null;
}

async function loop() {
  try {
    const text = await scanOnce();
    if (text && text !== lastText) { lastText = text; onText(text); }
  } catch { /* skip this frame */ }
  requestAnimationFrame(loop);
}

$('startBtn').addEventListener('click', start);
$('forgetBtn').addEventListener('click', () => {
  localStorage.removeItem(KEY);
  rx = new Receiver([]);
  lastId = null;
  render();
});
if (!window.isSecureContext) $('camNote').textContent = 'Camera access needs https (GitHub Pages provides it).';
$('intro').textContent = rx.estimate.size
  ? `This phone kept ${rx.estimate.size} lines from last time. It will only fetch what changed.`
  : 'This phone has no copy yet. The first sync downloads the whole list; later ones only fetch changes.';
render();
