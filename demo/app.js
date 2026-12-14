import { Broadcaster, Receiver } from '../src/index.js';
import { drawQr } from './qr.js';
import { priceList, edit, behind, rand } from './data.js';

const CELLS_PER_FRAME = 6;
const $ = (id) => document.getElementById(id);

// ---- state ------------------------------------------------------------------
let list = priceList(600);
let tower = new Broadcaster(list, { cellsPerFrame: CELLS_PER_FRAME });
let frame = 0;
let fps = 6;
let loss = 0.15;
let playing = true;
let sinceReset = 0;
const lossRand = rand(99);

const PHONES = [
  { name: 'Shop counter phone', lag: 2 },
  { name: 'Delivery rider', lag: 30 },
  { name: 'Back-office tablet', lag: 200 },
  { name: 'Brand-new phone', lag: Infinity },
];

function lagText(lag) {
  return lag === Infinity ? 'Empty: has never synced' : `${lag} product${lag === 1 ? '' : 's'} out of date`;
}

function resetPhones() {
  PHONES.forEach((p, i) => {
    p.rx = new Receiver(behind(list, p.lag, 1000 + i * 17 + frame));
    p.watched = 0;
    p.doneAt = null;
    p.label = lagText(p.lag);
    p.startApplied = 0;
    p.rx.added = []; p.rx.removed = [];
    p.last = '';
  });
  sinceReset = 0;
  renderPhones(true);
}

function applied(p) {
  return p.rx.added.length + p.rx.removed.length - p.startApplied;
}

/** Products changed = distinct product numbers among the lines fixed since the last reset. */
function productsChanged(p) {
  const ids = new Set();
  const all = [...p.rx.added, ...p.rx.removed];
  for (const it of all) ids.add(dec.decode(it.bytes.subarray(0, 5)));
  return ids.size;
}

// ---- rendering ----------------------------------------------------------------
function renderPhones(build = false) {
  const host = $('phones');
  if (build) {
    host.innerHTML = '';
    for (const p of PHONES) {
      const el = document.createElement('div');
      el.className = 'phone';
      el.innerHTML = `<span class="who"></span><span class="lag"></span>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        <span class="stat"></span><span class="last"></span>`;
      el.querySelector('.who').textContent = p.name;
      host.appendChild(el);
      p.el = el;
    }
  }
  for (const p of PHONES) {
    const done = p.rx.done;
    const got = applied(p);
    const rem = p.rx.estimateRemaining() ?? 1;
    const pct = done ? 100 : Math.min(97, Math.round((100 * got) / Math.max(1, got + rem)));
    p.el.classList.toggle('done', done);
    const prods = productsChanged(p);
    p.el.querySelector('.lag').textContent = done ? `Up to date: ${prods} product${prods === 1 ? '' : 's'} fixed` : p.label;
    const bar = p.el.querySelector('.bar');
    bar.setAttribute('aria-valuenow', String(pct));
    bar.querySelector('i').style.width = pct + '%';
    const secs = (p.watched / fps).toFixed(1);
    p.el.querySelector('.stat').innerHTML = done
      ? `Watched <b>${p.doneAt}</b> frames`
      : `Watching: <b>${p.watched}</b> frames, ${secs} s`;
    p.el.querySelector('.last').textContent = p.last ? `Latest fix: ${p.last}` : '';
  }
  const full = Math.ceil((tower.items.length * 1.02) / CELLS_PER_FRAME);
  $('versusBar').style.width = Math.min(100, (100 * sinceReset) / full) + '%';
  $('versusText').textContent =
    `A full re-send of ${tower.items.length} lines needs about ${full} frames (${(full / fps).toFixed(0)} s at this speed) for every phone, even the ones that were only two changes behind.`;
}

const dec = new TextDecoder();
function tick() {
  const text = tower.frameText(frame);
  const n = drawQr($('qr'), text);
  $('frameNo').textContent = frame;
  $('bytesPerFrame').textContent = tower.frame(frame).length;
  $('qr').setAttribute('aria-label', `Animated QR broadcast, frame ${frame}, ${n} by ${n} modules`);
  sinceReset++;
  for (const p of PHONES) {
    if (p.rx.done) continue;
    p.watched++;
    if (lossRand() < loss) continue; // this phone's camera missed the frame
    const before = p.rx.added.length;
    p.rx.push(text);
    if (p.rx.added.length > before) p.last = dec.decode(p.rx.added.at(-1).bytes);
    if (p.rx.done) p.doneAt = p.watched;
  }
  frame++;
  renderPhones();
}

let timer = null;
function schedule() {
  clearInterval(timer);
  if (playing) timer = setInterval(tick, 1000 / fps);
  $('qrFrame').classList.toggle('paused', !playing);
  $('playBtn').textContent = playing ? 'Pause' : 'Play';
}

function changeList(kind, k) {
  list = edit(list, kind, k, frame + 7);
  tower = new Broadcaster(list, { cellsPerFrame: CELLS_PER_FRAME });
  $('listInfo').textContent = `Village shop price list, ${tower.items.length} lines`;
  const what = kind === 'price' ? `${k} prices changed` : kind === 'add' ? `${k} products added` : `${k} products removed`;
  for (const p of PHONES) {
    p.label = p.rx.done ? `Behind again: ${what}` : p.label;
    p.watched = 0;
    p.doneAt = null;
    p.rx.added = []; p.rx.removed = [];
    p.startApplied = 0;
  }
  sinceReset = 0;
  renderPhones();
}

// ---- wiring -------------------------------------------------------------------
$('playBtn').addEventListener('click', () => { playing = !playing; schedule(); });
$('fps').addEventListener('input', (e) => { fps = +e.target.value; $('fpsOut').textContent = fps; schedule(); });
$('loss').addEventListener('input', (e) => { loss = +e.target.value / 100; $('lossOut').textContent = e.target.value + '%'; });
$('resetBtn').addEventListener('click', resetPhones);
document.querySelectorAll('[data-edit]').forEach((b) =>
  b.addEventListener('click', () => changeList(b.dataset.edit, +b.dataset.k)));

$('listInfo').textContent = `Village shop price list, ${tower.items.length} lines`;
const recv = new URL('receive.html', location.href).href;
$('receiverLink').href = recv;
drawQr($('linkQr'), recv, 'Byte');
if (matchMedia('(prefers-reduced-motion: reduce)').matches) { fps = 3; $('fps').value = 3; $('fpsOut').textContent = 3; }
resetPhones();
tick();
schedule();
