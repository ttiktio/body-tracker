// The measurement guide has two views: the rotatable 3D mannequin (body3d.js,
// loaded on demand) and the supplied anatomy illustration, whose landmarks are
// mapped to that exact image, independent of viewport size and zoom.
(function () {
  const $ = id => document.getElementById(id);
  const guide = $('anatomyGuide'), figure = $('anatomyFigure'), image = $('anatomyImage');
  const t = key => window.bodyTrackerText?.(key) || key;
  const W = 1008, H = 1792;
  const zones = {
    neck: { x: 510, y: 281, rx: 58, ry: 13 },
    chest: { x: 502, y: 436, rx: 167, ry: 18 },
    waist: { x: 497, y: 677, rx: 151, ry: 17 },
    hip: { x: 500, y: 830, rx: 179, ry: 20 },
    arm: { x: 304, y: 482, rx: 37, ry: 11, angle: 12 },
    thigh: { x: 406, y: 1055, rx: 67, ry: 14 }
  };
  const MODE_KEY = 'bodyTrackerGuideView';
  const status = { '3d': 'loading', image: 'loading' };
  let zoom = 1, mode = '3d', body = null, bodyRequested = false, fellBack = false;
  try { if (localStorage.getItem(MODE_KEY) === 'image') mode = 'image'; } catch {}
  let selected = guide.dataset.part || 'waist', sex = guide.dataset.sex || 'male';
  function landmark(part) {
    const zone = { ...zones[part] };
    if (part === 'waist' && sex === 'female') { zone.y = 615; zone.rx = 145; }
    return zone;
  }
  const set = (id, attrs) => Object.entries(attrs).forEach(([key, value]) => $(id).setAttribute(key, String(value)));
  function updateZoom() {
    const zone = landmark(selected);
    figure.style.transformOrigin = `${zone.x / W * 100}% ${zone.y / H * 100}%`;
    figure.style.transform = `scale(${zoom})`;
    body?.setZoom(zoom);
    $('anatomyZoomReset').textContent = `${Number(zoom.toFixed(2))}×`;
    $('anatomyZoomIn').disabled = zoom >= 2;
    $('anatomyZoomOut').disabled = zoom <= 1;
  }
  function showPart(part) {
    selected = zones[part] ? part : 'waist';
    const z = landmark(selected), rotation = `rotate(${z.angle || 0} ${z.x} ${z.y})`;
    const ellipse = { cx: z.x, cy: z.y, rx: z.rx, ry: z.ry, transform: rotation };
    set('tapeBack', ellipse); set('tapeBand', ellipse);
    set('tapeFront', { d: `M ${z.x-z.rx} ${z.y} A ${z.rx} ${z.ry} 0 0 0 ${z.x+z.rx} ${z.y}`, transform: rotation });
    const left = selected === 'arm';
    const start = z.x + (left ? -z.rx : z.rx), end = left ? 183 : 795;
    set('tapeLeader', { d: `M ${start} ${z.y} L ${end} ${z.y}` });
    set('tapeDot', { cx: start, cy: z.y });
    const callout = $('anatomyCallout');
    callout.textContent = t(selected);
    callout.style.top = `${z.y/H*100}%`;
    callout.style.left = `${end/W*100}%`;
    callout.classList.toggle('callout-left', left);
    $('modelCallout').textContent = t(selected);
    body?.setSex(sex); body?.setPart(selected); body?.refresh();
    document.querySelectorAll('.anatomy-hotspot').forEach(button => {
      const zone = landmark(button.dataset.part);
      button.style.left = `${(zone.x-zone.rx)/W*100}%`;
      button.style.top = `${(zone.y-27)/H*100}%`;
      button.style.width = `${zone.rx*2/W*100}%`;
      button.style.height = `${54/H*100}%`;
      button.setAttribute('aria-label', t(button.dataset.part));
      button.setAttribute('aria-pressed', String(button.dataset.part === selected));
    });
    updateZoom();
  }
  for (const part of Object.keys(zones)) {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'anatomy-hotspot'; button.dataset.part = part;
    button.addEventListener('click', () => window.selectBodyGuide(part));
    $('anatomyHotspots').appendChild(button);
  }
  function showStatus() {
    const value = status[mode], is3d = mode === '3d';
    $('modelStatus').classList.toggle('hidden', value === 'ready');
    $('modelStatus').dataset.error = String(value === 'error');
    $('modelStatusText').textContent = t(value === 'error' ? 'modelError' : is3d ? 'loading3d' : 'loadingModel');
    $('retryModel').classList.toggle('hidden', value !== 'error');
    $('modelCallout').classList.toggle('hidden', status['3d'] !== 'ready');
    const image = status.image === 'ready';
    $('anatomyOverlay').classList.toggle('hidden', !image);
    $('anatomyHotspots').classList.toggle('hidden', !image);
    $('anatomyCallout').classList.toggle('hidden', !image);
  }
  function setStatus(view, value) { status[view] = value; showStatus(); }
  function label(id, key) { $(id).dataset.i18n = key; $(id).textContent = t(key); }
  function showMode(next) {
    mode = next;
    const is3d = mode === '3d';
    guide.dataset.mode = mode;
    $('modelViewport').classList.toggle('hidden', !is3d);
    $('anatomyViewport').classList.toggle('hidden', is3d);
    $('viewButtons').classList.toggle('hidden', !is3d);
    label('guideSubtitle', is3d ? 'model3dSubtitle' : 'guideSubtitle');
    label('stageTitle', is3d ? 'model3dTitle' : 'anatomyModel');
    label('guideHint', is3d ? 'model3dHint' : fellBack ? 'model3dFallback' : 'anatomyHint');
    document.querySelectorAll('[data-guide-mode]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.guideMode === mode)));
    showStatus();
    if (is3d && !bodyRequested && onScreen) loadBody();
  }
  function markView(view) {
    document.querySelectorAll('[data-view]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.view === view)));
  }
  // Without WebGL, or offline before the model was cached, fall back to the image.
  function bodyFailed() {
    body?.destroy(); body = null; bodyRequested = false; fellBack = true;
    // A lost context cannot be reused, so the next attempt gets a fresh canvas.
    const canvas = $('bodyCanvas'); canvas.replaceWith(canvas.cloneNode());
    setStatus('3d', 'loading');
    if (mode === '3d') showMode('image');
  }
  async function loadBody() {
    bodyRequested = true;
    try {
      const { createBodyGuide } = await import('./body3d.js');
      body = await createBodyGuide($('bodyCanvas'), {
        part: selected, sex, callout: $('modelCallout'),
        onSelect: part => window.selectBodyGuide(part), onView: markView, onError: bodyFailed
      });
      fellBack = false;
      body.setSex(sex); body.setPart(selected); body.setZoom(zoom); markView('front');
      setStatus('3d', 'ready'); body.refresh();
    } catch (error) { console.warn('3D guide unavailable', error); bodyFailed(); }
  }
  // The 3D library is only fetched once the guide is actually on screen.
  let onScreen = false;
  new IntersectionObserver(entries => {
    onScreen = entries.at(-1).isIntersecting;
    if (onScreen && mode === '3d' && !bodyRequested) loadBody();
  }).observe(guide);
  document.querySelectorAll('[data-guide-mode]').forEach(button => button.addEventListener('click', () => {
    fellBack = false;
    try { localStorage.setItem(MODE_KEY, button.dataset.guideMode); } catch {}
    showMode(button.dataset.guideMode);
  }));
  document.querySelectorAll('[data-view]').forEach(button => button.addEventListener('click', () => {
    markView(button.dataset.view); body?.setView(button.dataset.view);
  }));
  image.addEventListener('load', () => setStatus('image', 'ready'));
  image.addEventListener('error', () => setStatus('image', 'error'));
  $('retryModel').addEventListener('click', () => {
    setStatus('image', 'loading');
    image.src = `./assets/anatomy-reference.jpg?retry=${Date.now()}`;
  });
  $('anatomyZoomIn').addEventListener('click', () => { zoom = Math.min(2, zoom+.25); updateZoom(); });
  $('anatomyZoomOut').addEventListener('click', () => { zoom = Math.max(1, zoom-.25); updateZoom(); });
  $('anatomyZoomReset').addEventListener('click', () => { zoom = 1; updateZoom(); });
  document.addEventListener('body-guide-change', event => { sex = event.detail.sex; showPart(event.detail.part); });
  document.addEventListener('body-language-change', () => { showStatus(); showPart(selected); });
  if (image.complete && image.naturalWidth > 0) status.image = 'ready';
  showMode(mode);
  showPart(selected);
  if (!measurements.length) showPage('add');
})();
