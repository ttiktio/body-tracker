(function (root) {
  'use strict';
  const PARTS_PER_INCH = 8;
  const MAX_TICKS = 120 * PARTS_PER_INCH;
  const GAP = 26;

  // Integer eighths keep 39 2/8 exactly 39.25, without decimal rounding.
  function ticksFromParts(whole, eighths) {
    if (!Number.isInteger(whole) || !Number.isInteger(eighths) || whole < 0 || eighths < 0 || eighths > 7) return null;
    const ticks = whole * PARTS_PER_INCH + eighths;
    return ticks <= MAX_TICKS ? ticks : null;
  }
  function readingFromTicks(ticks) {
    if (!Number.isInteger(ticks) || ticks < 0 || ticks > MAX_TICKS) throw new RangeError('Invalid eighth-inch reading');
    return { whole: Math.floor(ticks / PARTS_PER_INCH), eighths: ticks % PARTS_PER_INCH, decimal: String(ticks / PARTS_PER_INCH) };
  }
  if (typeof module === 'object' && module.exports) module.exports = { ticksFromParts, readingFromTicks, MAX_TICKS };
  if (!root.document) return;

  const $ = id => root.document.getElementById(id);
  const scroller = $('tapeScroll');
  if (!scroller) return;
  const track = $('tapeTrack'), wholeInput = $('tapeWhole'), fractionInput = $('tapeEighths'), targetInput = $('tapeTarget');
  const parts = ['waist', 'neck', 'hip', 'chest', 'arm', 'thigh'];
  const text = (key, values = {}) => Object.entries(values).reduce((s, [k, v]) => s.replaceAll(`{${k}}`, String(v)), root.bodyTrackerText(key));
  let currentTicks = ticksFromParts(39, 2), target = 'waist', lastWidth = 0, ready = false, frame = 0, drag = null;
  let activeMark = null;

  const fragment = root.document.createDocumentFragment();
  for (let ticks = 0; ticks <= MAX_TICKS; ticks++) {
    const mark = root.document.createElement('span');
    const eighths = ticks % 8;
    mark.className = `tape-tick ${eighths === 0 ? 'inch-tick' : eighths === 4 ? 'half-tick' : eighths % 2 === 0 ? 'quarter-tick' : 'eighth-tick'}`;
    mark.dataset.ticks = ticks;
    const label = root.document.createElement('span');
    label.textContent = eighths === 0 ? String(ticks / 8) : `${eighths}/8`;
    mark.appendChild(label); fragment.appendChild(mark);
  }
  track.appendChild(fragment);

  function feedback(message = '', error = false) {
    $('tapeFeedback').textContent = message;
    $('tapeFeedback').classList.toggle('is-error', error);
  }
  function fieldAvailable(part) {
    const field = $(part);
    return parts.includes(part) && field && !field.closest('.hidden');
  }
  function syncTargets() {
    for (const option of targetInput.options) {
      const available = fieldAvailable(option.value);
      option.disabled = !available; option.hidden = !available;
    }
    if (!fieldAvailable(target)) target = 'waist';
    targetInput.value = target;
  }
  function render() {
    const reading = readingFromTicks(currentTicks);
    $('tapeWholeReadout').textContent = reading.whole;
    $('tapeFractionReadout').textContent = `${reading.eighths}/8`;
    $('tapeDecimalReadout').textContent = reading.decimal;
    $('tapeEquation').textContent = `${reading.whole} + (${reading.eighths} ÷ 8) = ${reading.decimal}`;
    wholeInput.value = String(reading.whole); fractionInput.value = String(reading.eighths);
    wholeInput.setCustomValidity(''); wholeInput.removeAttribute('aria-invalid');
    for (const option of fractionInput.options) option.disabled = reading.whole === 120 && option.value !== '0';
    scroller.setAttribute('aria-valuenow', reading.decimal);
    scroller.setAttribute('aria-valuetext', text('tapeAriaValue', { whole: reading.whole, fraction: reading.eighths, value: reading.decimal }));
    $('tapePrevious').disabled = currentTicks === 0;
    $('tapeNext').disabled = currentTicks === MAX_TICKS;
    $('tapeApply').textContent = text('tapeUse', { value: reading.decimal });
    activeMark?.classList.remove('is-selected');
    activeMark = track.children[currentTicks]; activeMark?.classList.add('is-selected');
    const field = $(target), min = Number(field.min), max = Number(field.max);
    const outsideRange = Number(reading.decimal) < min || Number(reading.decimal) > max;
    $('tapeApply').disabled = outsideRange;
    if (outsideRange) feedback(text('tapeFieldRange', { part: root.bodyTrackerText(target), min, max }), true);
  }
  function setTicks(ticks, move = true) {
    currentTicks = Math.max(0, Math.min(MAX_TICKS, Math.round(ticks)));
    feedback(); render();
    if (move && ready) scroller.scrollLeft = currentTicks * GAP;
  }
  function resize() {
    const width = scroller.clientWidth;
    if (!width) { ready = false; lastWidth = 0; return; }
    if (width === lastWidth && ready) return;
    lastWidth = width;
    track.style.setProperty('--tape-edge', `${Math.max(0, (width - GAP) / 2)}px`);
    ready = true; scroller.scrollLeft = currentTicks * GAP;
  }
  scroller.addEventListener('scroll', () => {
    if (!ready || !scroller.clientWidth || frame) return;
    frame = root.requestAnimationFrame(() => {
      frame = 0;
      const next = Math.max(0, Math.min(MAX_TICKS, Math.round(scroller.scrollLeft / GAP)));
      if (next !== currentTicks) setTicks(next, false);
    });
  }, { passive: true });
  scroller.addEventListener('keydown', event => {
    const delta = event.shiftKey ? 8 : 1;
    const keys = { ArrowLeft: -delta, ArrowRight: delta, ArrowDown: -delta, ArrowUp: delta, PageDown: -8, PageUp: 8 };
    if (!(event.key in keys) && event.key !== 'Home' && event.key !== 'End') return;
    event.preventDefault();
    setTicks(event.key === 'Home' ? 0 : event.key === 'End' ? MAX_TICKS : currentTicks + keys[event.key]);
  });
  // Touch uses native horizontal scrolling and momentum. Mouse dragging is added
  // without intercepting vertical page scrolling or pinch-to-zoom gestures.
  scroller.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    event.preventDefault(); scroller.focus({ preventScroll: true });
    drag = { x: event.clientX, scroll: scroller.scrollLeft, moved: false, id: event.pointerId };
    scroller.classList.add('is-dragging'); scroller.setPointerCapture?.(event.pointerId);
  });
  scroller.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    if (Math.abs(event.clientX - drag.x) > 3) drag.moved = true;
    scroller.scrollLeft = drag.scroll - (event.clientX - drag.x);
  });
  function endDrag(event) {
    if (!drag || event.pointerId !== drag.id) return;
    const clicked = !drag.moved && event.type === 'pointerup';
    const offset = clicked ? event.clientX - scroller.getBoundingClientRect().left - scroller.clientWidth / 2 : 0;
    const ticks = (scroller.scrollLeft + offset) / GAP;
    drag = null; scroller.classList.remove('is-dragging'); setTicks(ticks);
  }
  scroller.addEventListener('pointerup', endDrag);
  scroller.addEventListener('pointercancel', endDrag);
  $('tapePrevious').addEventListener('click', () => setTicks(currentTicks - 1));
  $('tapeNext').addEventListener('click', () => setTicks(currentTicks + 1));

  function jump() {
    const whole = wholeInput.value === '' ? NaN : Number(wholeInput.value);
    const eighths = whole === 120 ? 0 : Number(fractionInput.value);
    const next = ticksFromParts(whole, eighths);
    if (next === null) {
      wholeInput.setCustomValidity(text('tapeInvalidWhole'));
      wholeInput.setAttribute('aria-invalid', 'true');
      $('tapeApply').disabled = true;
      feedback(text('tapeInvalidWhole'), true); return false;
    }
    setTicks(next);
    return true;
  }
  wholeInput.addEventListener('change', jump);
  fractionInput.addEventListener('change', jump);
  wholeInput.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); jump(); } });
  targetInput.addEventListener('change', () => {
    target = targetInput.value; syncTargets(); feedback(); render(); root.selectBodyGuide(target);
  });
  root.document.addEventListener('body-guide-change', event => {
    syncTargets();
    if (fieldAvailable(event.detail.part)) target = event.detail.part;
    targetInput.value = target; feedback(); render();
  });
  root.document.addEventListener('body-language-change', () => { feedback(); render(); translateAria(); });
  function translateAria() {
    $('tapePrevious').setAttribute('aria-label', text('tapePrevious'));
    $('tapeNext').setAttribute('aria-label', text('tapeNext'));
  }
  $('openTapeHelper').addEventListener('click', () => {
    resize();
    $('tapeHelper').scrollIntoView({ behavior: root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
    scroller.focus({ preventScroll: true });
  });
  $('tapeApply').addEventListener('click', () => {
    if (!jump()) return;
    syncTargets();
    const field = $(target), reading = readingFromTicks(currentTicks), value = Number(reading.decimal);
    const min = Number(field.min), max = Number(field.max);
    if (value < min || value > max) { feedback(text('tapeFieldRange', { part: root.bodyTrackerText(target), min, max }), true); return; }
    field.value = reading.decimal;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));
    root.selectBodyGuide(target);
    field.scrollIntoView({ behavior: root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'center' });
    field.focus({ preventScroll: true });
    feedback(text('tapeApplied', { value: reading.decimal, part: root.bodyTrackerText(target) }));
  });
  const observer = 'ResizeObserver' in root ? new root.ResizeObserver(resize) : null;
  observer?.observe(scroller);
  root.addEventListener('resize', resize);
  // Handles initial layout and showing a previously hidden measurement page.
  const pageObserver = new MutationObserver(resize);
  pageObserver.observe($('addPage'), { attributes: true, attributeFilter: ['class'] });
  syncTargets(); render(); translateAria(); resize();
})(typeof window === 'undefined' ? globalThis : window);
