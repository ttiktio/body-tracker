import { EXERCISES, MUSCLE_NAMES, MUSCLE_PART, PARTS } from './exercises-data.js';

const $ = id => document.getElementById(id);
const PLAY = 'M8 5v14l11-7z', PAUSE = 'M7 5h4v14H7zM13 5h4v14h-4z';
let current = EXERCISES.find(e => e.id === location.hash.slice(1)) || EXERCISES[0];
let stage = null, foundTimer = 0;

const button = (text, attributes, click) => {
  const node = document.createElement('button'); node.type = 'button'; node.textContent = text;
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.addEventListener('click', click); return node;
};
const items = (id, texts) => $(id).replaceChildren(...texts.map(text => Object.assign(document.createElement('li'), { textContent: text })));

function openPart(part) { choose(EXERCISES.find(e => e.part === part)); }
function choose(exercise) {
  current = exercise;
  history.replaceState(null, '', `#${exercise.id}`);
  render();
  stage?.show(exercise); markView(null);
  $('found').hidden = true;
}

function render() {
  for (const node of $('parts').children) node.setAttribute('aria-current', String(node.dataset.part === current.part));
  $('picks').replaceChildren(...EXERCISES.filter(e => e.part === current.part)
    .map(e => { const node = button(e.name, { 'aria-pressed': String(e === current), 'data-exercise': e.id }, () => { choose(e); $('picks').querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); }); return node; }));
  // Scroll the two strips only, never the page.
  for (const strip of [$('parts'), $('picks')]) {
    const node = strip.querySelector('[aria-current="true"],[aria-pressed="true"]');
    strip.scrollLeft = node.offsetLeft - strip.offsetLeft - (strip.clientWidth - node.offsetWidth) / 2;
  }
  $('name').textContent = current.name; $('english').textContent = current.en;
  $('gear').textContent = current.gear; $('dose').textContent = current.dose;
  $('muscles').replaceChildren(...[[current.main, 'กล้ามเนื้อหลัก', 'main'], [current.helps, 'กล้ามเนื้อช่วย', '']].filter(([list]) => list.length).map(([list, label, kind]) => {
    const node = document.createElement('li'), note = document.createElement('span'); node.className = kind;
    const names = document.createElement('div'); note.textContent = ` ${label}`; names.append(list.map(m => MUSCLE_NAMES[m]).join(', '), note);
    node.append(names); return node;
  }));
  items('steps', current.steps); items('avoid', current.avoid);
}

function markView(view) { document.querySelectorAll('[data-view]').forEach(node => node.setAttribute('aria-pressed', String(node.dataset.view === view))); }
function setPlaying(on) { stage?.play(on); $('playIcon').setAttribute('d', on ? PAUSE : PLAY); $('play').setAttribute('aria-label', on ? 'หยุด' : 'เล่น'); }
function showPhase({ progress, effort }) {
  if (document.activeElement !== $('seek') || stage?.playing) $('seek').value = Math.round(progress * 1000);
  const text = current.hold ? 'ค้างไว้ หายใจสม่ำเสมอ' : current.swing ? 'หมุนสลับข้าง หายใจออกตอนหมุน' : effort ? 'ออกแรง หายใจออก' : 'ผ่อนกลับ หายใจเข้า';
  if ($('phase').textContent !== text) $('phase').textContent = text;
  $('phase').classList.toggle('effort', effort && !current.hold && !current.swing);
}
function pick(muscle) {
  clearTimeout(foundTimer); stage.choose(muscle); $('found').hidden = !muscle;
  if (!muscle) return;
  const part = PARTS.find(p => p.id === MUSCLE_PART[muscle]);
  $('found').textContent = part.id === current.part ? MUSCLE_NAMES[muscle] : `${MUSCLE_NAMES[muscle]} · ดูท่าส่วน${part.name}`;
  $('found').onclick = () => { if (part.id !== current.part) openPart(part.id); };
  foundTimer = setTimeout(() => { $('found').hidden = true; stage.choose(null); }, 6000);
}
function failed(error) {
  if (error) console.warn('3D stage unavailable', error);
  stage = null; $('status').hidden = false; $('phase').textContent = '';
  $('status').textContent = 'เปิดหุ่น 3D บนอุปกรณ์นี้ไม่ได้ ยังอ่านวิธีทำของแต่ละท่าได้ตามปกติ หรือลองโหลดหน้าใหม่';
}

$('parts').append(...PARTS.map(p => button(p.name, { 'data-part': p.id }, () => openPart(p.id))));
$('play').addEventListener('click', () => stage && setPlaying(!stage.playing));
$('seek').addEventListener('input', () => { if (!stage) return; setPlaying(false); stage.seek($('seek').value / 1000); });
$('slow').addEventListener('click', () => { const on = $('slow').getAttribute('aria-pressed') !== 'true'; $('slow').setAttribute('aria-pressed', String(on)); stage?.setSpeed(on ? .5 : 1); });
document.querySelectorAll('[data-view]').forEach(node => node.addEventListener('click', () => { markView(node.dataset.view); stage?.look(Number(node.dataset.view)); }));
addEventListener('hashchange', () => { const next = EXERCISES.find(e => e.id === location.hash.slice(1)); if (next && next !== current) choose(next); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});

render(); markView(null);
try {
  const { createStage } = await import('./exercise-stage.js');
  stage = await createStage($('canvas'), { onFrame: showPhase, onPick: pick, onTurn: () => markView(null), onLost: () => failed() });
  stage.show(current, true); setPlaying(stage.playing); $('status').hidden = true;
  if ($('slow').getAttribute('aria-pressed') === 'true') stage.setSpeed(.5);
} catch (error) { failed(error); }
