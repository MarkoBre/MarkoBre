'use strict';

const el = id => document.getElementById(id);
const box = el('log');
const canvas = el('trace');
const slider = el('scrub');
let result = null;
let ceiling = 1;

function fmt(n) {
  return String(Number(n.toFixed(n > 0 && n < 1 ? 3 : 1)));
}

function ms(n, upperBound) {
  return n === null ? '—' : (upperBound ? '<' : '') + fmt(n) + ' ms';
}

function draw() {
  if (!result || !result.count || !canvas.clientWidth) return;
  const {samples} = result;
  const i = Number(slider.value);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio, ratio);
  const x = j => samples.length === 1 ? w / 2 : 6 + j / (samples.length - 1) * (w - 12);
  const y = v => h - 6 - v / ceiling * (h - 12);
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#303847';
  for (const fraction of [0, 0.5, 1]) {
    const level = y(ceiling * fraction);
    ctx.beginPath();
    ctx.moveTo(0, level);
    ctx.lineTo(w, level);
    ctx.stroke();
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = '#ff536b';
  ctx.beginPath();
  let start = true;
  samples.forEach((point, j) => {
    if (point === null) {
      start = true;
      ctx.fillStyle = '#ff6379';
      ctx.fillRect(x(j) - 1, h - 11, 2, 10);
      return;
    }
    if (start) ctx.moveTo(x(j), y(point.ms));
    else ctx.lineTo(x(j), y(point.ms));
    start = false;
    if (samples.length < 110 || (!samples[j-1] && !samples[j+1])) {
      ctx.fillStyle = '#e2e8f2';
      ctx.fillRect(x(j) - 1.6, y(point.ms) - 1.6, 3.2, 3.2);
    }
  });
  ctx.stroke();

  const active = samples[i];
  ctx.fillStyle = '#8995a7';
  ctx.fillRect(x(i), 0, 1, h);
  ctx.beginPath();
  ctx.arc(x(i), active ? y(active.ms) : h - 6, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ff516a';
  ctx.fill();
  ctx.strokeStyle = 'white';
  ctx.stroke();
  const details = 'Entry ' + (i + 1) + ' · ' + (active ? ms(active.ms, active.below) : 'timeout');
  el('reading').textContent = details;
  slider.setAttribute('aria-valuetext', details);
}

function clearResult(message) {
  result = null;
  el('origin').textContent = 'Ping output';
  el('origin').className = 'input';
  el('count').textContent = '';
  el('results').hidden = true;
  el('msg').textContent = message;
}

function plot() {
  const raw = box.value.trim();
  const demo = raw === demoLog;
  if (!raw) {
    clearResult('Paste a ping run below or choose Example.');
    return;
  }
  try {
    result = parsePing(raw);
  } catch (err) {
    clearResult(err.message);
    return;
  }

  const r = result;
  el('origin').textContent = demo ? 'Example data' : 'Pasted log';
  el('origin').className = demo ? '' : 'input';
  el('results').hidden = false;
  el('count').textContent = r.sent === null
    ? r.count + ' timed replies'
    : r.received + ' of ' + r.sent + ' received';
  el('avg').textContent = ms(r.mean, r.bounded);
  el('peak').textContent = ms(r.peak, r.peakBounded);
  el('loss').textContent = r.loss === null ? '—' : fmt(r.loss) + '%';

  const hints = [];
  if (!r.count) hints.push('No timed replies to plot.');
  if (r.missed) hints.push('Red ticks mark explicit timeouts (' + r.missed + ').');
  if (r.loss === null) hints.push('Include the final packet counts to see loss.');
  if (r.received !== null && r.received !== r.count) {
    hints.push('Statistics use the ' + r.count + ' visible times. Loss uses the summary.');
  }
  if (r.sent !== null && r.sent - r.received > r.missed) {
    hints.push('Unprinted timeouts are included in loss only.');
  }
  if (r.bounded) hints.push('Less-than times are counted at their upper bound.');
  el('msg').textContent = hints.join(' ');
  el('graph').hidden = !r.count;
  if (!r.count) return;

  const step = 10 ** Math.floor(Math.log10(r.peak || 1));
  ceiling = Math.max(step, Math.ceil(r.peak / step * 2) * step / 2);
  el('top').textContent = fmt(ceiling) + ' ms';
  el('middle').textContent = fmt(ceiling / 2);
  slider.max = String(r.samples.length - 1);
  slider.disabled = r.samples.length === 1;
  slider.value = String(r.samples.findIndex(s => s && s.ms === r.peak));
  draw();
}

function showExample() {
  box.value = demoLog;
  plot();
}

function inspect(e) {
  if (!result || !result.count) return;
  const px = e.clientX - canvas.getBoundingClientRect().left - 6;
  const fraction = Math.min(1, Math.max(0, px / (canvas.clientWidth - 12)));
  slider.value = String(Math.round(fraction * (result.samples.length - 1)));
  draw();
}

el('plot').addEventListener('click', plot);
el('example').addEventListener('click', showExample);
el('clear').addEventListener('click', () => {
  box.value = '';
  plot();
  box.focus();
});
box.addEventListener('focus', () => { if (box.value === demoLog) box.select(); });
box.addEventListener('paste', () => { if (box.value === demoLog) box.select(); });
box.addEventListener('input', e => {
  if (e.inputType === 'insertFromPaste') plot();
  else clearResult('Select Plot replies to refresh the graph.');
});
slider.addEventListener('input', draw);
canvas.addEventListener('pointermove', inspect);
canvas.addEventListener('pointerdown', inspect);
window.addEventListener('resize', draw);
showExample();
