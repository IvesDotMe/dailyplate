// All camera work is scoped to the open scanner. Only the barcode leaves the browser.
let scanSession = null;
let preferredZoom = matchMedia('(pointer: coarse)').matches ? 2 : 1;
let preferredCamera = '';

function stopCamera() {
  const session = scanSession;
  if (!session) return;
  scanSession = null;
  session.abort.abort();
  clearTimeout(session.timer);
  session.stream?.getTracks().forEach((t) => t.stop());
  session.video.srcObject = null;
  session.video.style.transform = '';
  $('zoom-controls').hidden = true;
  $('camera-select').hidden = true;
  $('scanner-placeholder').classList.remove('hidden');
  $('start-camera').hidden = false;
  $('start-camera').disabled = false;
  $('start-camera').textContent = 'Restart camera';
}

function scanDialog(meal = defaultMeal()) {
  modal(
    'Scan barcode',
    `
 <div id="scanner-view">
 <div class="scanner-box">
   <video id="video" playsinline muted autoplay></video>
   <div class="scan-guide"></div>
   <div id="scanner-placeholder" class="scanner-placeholder">Use your camera to scan a food barcode.</div>
 </div>
 <div id="zoom-controls" hidden>
   <button id="zoom-out" aria-label="Zoom out">−</button>
   <input id="zoom" aria-label="Camera zoom" type="range" min="1" max="3" step="0.1">
   <button id="zoom-in" aria-label="Zoom in">+</button>
   <output id="zoom-label" for="zoom"></output>
 </div>
 <select id="camera-select" aria-label="Choose camera" hidden></select>
 <button class="btn secondary" id="start-camera">Start camera</button>
 </div>
 <p class="message" id="scan-message" role="status" aria-atomic="true">Centre the barcode in the frame.</p>
 <form id="barcode-form" novalidate><div class="scan-input">
 <label class="field">Barcode number<input name="barcode" inputmode="numeric" autocomplete="off" required aria-describedby="scan-message" placeholder="Enter barcode"></label>
 <button class="btn" type="submit">Look up</button></div></form>
 <button class="btn secondary" id="scan-again" hidden>Scan again</button>
 <button class="btn secondary" id="scan-manual">Enter food manually</button>`,
  );
  const form = $('barcode-form');
  $('start-camera').onclick = $('scan-again').onclick = () => startCamera(meal);
  $('camera-select').onchange = (e) => startCamera(meal, e.target.value);
  $('scan-manual').onclick = () =>
    foodForm({ barcode: barcodeNumber(form.elements.barcode.value) }, meal);
  form.elements.barcode.oninput = () => {
    if ($('scan-message').dataset.state === 'error') {
      lookupStatus('ready', 'Check all digits, including any leading zeros.');
    }
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    lookup(form.elements.barcode.value, meal);
  };
  $('modal').scrollTop = 0;
  startCamera(meal);
}

function barcodeNumber(input) {
  return String(input).replace(/[\s-]/g, '');
}

async function fetchProduct(code, signal) {
  const missing =
    'Open Food Facts has no match for ' +
    code +
    '. Check the digits or enter the food manually.';
  const invalid = 'Open Food Facts sent an unreadable response. Try again.';
  try {
    const response = await fetch(
      'https://world.openfoodfacts.org/api/v2/product/' +
        encodeURIComponent(code) +
        '.json?fields=code,product_name,product_name_en,brands,nutriments,nutrition_data_per,serving_quantity,serving_quantity_unit',
      { signal, cache: 'no-store' },
    );
    if (response.status === 404) return { error: missing };
    if (response.status === 429)
      return {
        error:
          'Open Food Facts received too many requests (429). Wait a minute and retry.',
      };
    if (!response.ok)
      return {
        error:
          'Open Food Facts returned an error (HTTP ' +
          response.status +
          '). Try again shortly.',
      };
    const result = await response.json();
    if (result?.status === 0) return { error: missing };
    if (
      !result?.product ||
      typeof result.product !== 'object' ||
      Array.isArray(result.product)
    )
      return { error: invalid };
    const food = Core.fromProduct(result, code);
    return food ? { food } : { error: invalid };
  } catch (error) {
    if (signal.aborted)
      return {
        error:
          'Open Food Facts took longer than 12 seconds. Tap Retry to try again.',
      };
    if (error.name === 'SyntaxError') return { error: invalid };
    return {
      error:
        navigator.onLine === false
          ? 'You’re offline. Reconnect to look up this barcode.'
          : 'Couldn’t reach Open Food Facts. Check your connection and retry.',
    };
  }
}

function lookupStatus(state, message) {
  const loading = state === 'loading';
  const form = $('barcode-form');
  const btn = form.querySelector('button');
  const msg = $('scan-message');
  $('scanner-view').hidden = state !== 'camera';
  $('scan-again').hidden = loading || state === 'camera';
  form.setAttribute('aria-busy', String(loading));
  form.elements.barcode.readOnly = loading;
  btn.disabled = loading;
  btn.textContent = loading
    ? 'Checking…'
    : state === 'error'
      ? 'Retry'
      : 'Look up';
  msg.dataset.state = state;
  msg.textContent = message;
}

async function listCameras(session, track) {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    if (session !== scanSession) return;
    const inputs = devices.filter((d) => d.kind === 'videoinput' && d.deviceId);
    if (inputs.length < 2) return;
    const select = $('camera-select');
    select.replaceChildren(
      ...inputs.map(
        (d, i) => new Option(d.label || 'Camera ' + (i + 1), d.deviceId),
      ),
    );
    select.value =
      track.getSettings?.().deviceId ||
      inputs.find((d) => d.label === track.label)?.deviceId ||
      '';
    select.hidden = false;
  } catch {
    /* The current camera still works without device enumeration. */
  }
}

function setupZoom(session, track) {
  const video = session.video,
    slider = $('zoom'),
    minus = $('zoom-out'),
    plus = $('zoom-in');
  const signal = session.abort.signal;
  const caps = track.getCapabilities?.() || {};
  const continuous = caps.focusMode?.includes('continuous');
  const baseZoom = track.getSettings?.().zoom;
  const range = caps.zoom;
  let useCamera = !!(
    range?.max > range?.min &&
    baseZoom > 0 &&
    track.applyConstraints
  );
  let busy = false,
    focusPending = continuous;
  const paint = () => {
    // The track may clamp or silently ignore zoom. Crop only the remaining factor.
    const actual =
      baseZoom > 0 ? (track.getSettings?.().zoom || baseZoom) / baseZoom : 1;
    session.crop = Math.max(1, preferredZoom / actual);
    video.style.transform = 'scale(' + session.crop + ')';
  };
  async function apply() {
    if (busy) return;
    busy = true;
    const target = preferredZoom;
    try {
      const advanced = [];
      if (continuous) advanced.push({ focusMode: 'continuous' });
      if (useCamera) {
        const step = range.step || 0.01;
        const steps = Math.floor((target * baseZoom - range.min) / step + 1e-6);
        advanced.push({
          zoom: Math.min(
            range.max,
            Math.max(range.min, range.min + steps * step),
          ),
        });
      }
      if (advanced.length && (useCamera || focusPending))
        await track.applyConstraints({ advanced });
    } catch {
      useCamera = false;
      if (continuous && session === scanSession) {
        try {
          await track.applyConstraints({
            advanced: [{ focusMode: 'continuous' }],
          });
        } catch {}
      }
    } finally {
      busy = false;
      focusPending = false;
      if (session === scanSession) {
        paint();
        if (preferredZoom !== target) apply();
      }
    }
  }
  function set(value) {
    slider.value = value;
    preferredZoom = slider.valueAsNumber;
    $('zoom-label').value = preferredZoom.toFixed(1) + '×';
    minus.disabled = preferredZoom <= 1;
    plus.disabled = preferredZoom >= 3;
    paint();
    apply();
  }
  slider.oninput = () => set(slider.value);
  minus.onclick = () => set(preferredZoom - 0.5);
  plus.onclick = () => set(preferredZoom + 0.5);
  const box = video.parentElement;
  const distance = ([a, b]) =>
    Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  let startDistance = 0,
    initial = 1;
  box.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 2) {
        initial = preferredZoom;
        startDistance = distance(e.touches);
      }
    },
    { signal, passive: true },
  );
  box.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2 && startDistance) {
        e.preventDefault();
        set((initial * distance(e.touches)) / startDistance);
      }
    },
    { signal, passive: false },
  );
  $('zoom-controls').hidden = false;
  set(preferredZoom);
}

async function readCamera(session, meal) {
  let detector;
  if ('BarcodeDetector' in window) {
    try {
      const supported = await BarcodeDetector.getSupportedFormats();
      const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e'].filter((f) =>
        supported.includes(f),
      );
      if (formats.length) detector = new BarcodeDetector({ formats });
    } catch {}
  }
  const canvas = document.createElement('canvas');
  let last = '',
    seen = 0;
  async function tick() {
    if (session !== scanSession) return;
    let code;
    try {
      if (BarcodeFallback.capture(session.video, canvas, session.crop)) {
        if (detector) {
          try {
            const results = await detector.detect(canvas);
            code = results.find((x) => /^\d{8,14}$/.test(x.rawValue))?.rawValue;
          } catch {
            detector = null;
          }
        }
        if (!code) code = BarcodeFallback.scanFrame(canvas);
      }
    } catch {
      /* A frame may be unavailable during a lens change. */
    }
    if (session !== scanSession) return;
    if (code) {
      const now = performance.now();
      if (code === last && now - seen < 1000) {
        $('barcode-form').elements.barcode.value = code;
        lookup(code, meal);
        return;
      }
      last = code;
      seen = now;
    }
    session.timer = setTimeout(tick, 160);
  }
  tick();
}

async function startCamera(meal, deviceId = preferredCamera) {
  stopCamera();
  lookupStatus('camera', 'Requesting camera access…');
  const msg = $('scan-message'),
    btn = $('start-camera'),
    video = $('video');
  const devices = navigator.mediaDevices;
  if (!devices?.getUserMedia) {
    msg.textContent =
      'Camera access is unavailable. Open the app over HTTPS or enter the barcode below.';
    return;
  }
  btn.disabled = true;
  const session = { video, abort: new AbortController(), crop: 1 };
  scanSession = session;
  const fail = (message) => {
    if (session !== scanSession) return;
    stopCamera();
    msg.textContent = message;
  };
  try {
    const constraints = {
      ...(deviceId
        ? { deviceId: { exact: deviceId } }
        : { facingMode: { ideal: 'environment' } }),
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 24 },
    };
    if (devices.getSupportedConstraints?.().zoom) constraints.zoom = true;
    const open = () =>
      devices.getUserMedia({ video: constraints, audio: false });
    let camera;
    try {
      camera = await open();
    } catch (error) {
      // Some browsers advertise zoom but reject it on a particular camera.
      if (
        session !== scanSession ||
        !constraints.zoom ||
        !['OverconstrainedError', 'TypeError'].includes(error.name)
      )
        throw error;
      delete constraints.zoom;
      camera = await open();
    }
    if (session !== scanSession) {
      camera.getTracks().forEach((t) => t.stop());
      return;
    }
    session.stream = camera;
    const track = camera.getVideoTracks()[0];
    track.addEventListener(
      'ended',
      () => fail('Camera stopped. Restart it or type the barcode below.'),
      { signal: session.abort.signal },
    );
    video.srcObject = camera;
    await video.play();
    if (session !== scanSession) return;
    preferredCamera = deviceId;
    $('scanner-placeholder').classList.add('hidden');
    btn.hidden = true;
    setupZoom(session, track);
    listCameras(session, track);
    msg.textContent =
      'Fit all the bars inside the frame. If blurry, move back and zoom in.';
    readCamera(session, meal);
  } catch (e) {
    if (session !== scanSession) return;
    if (deviceId && e.name !== 'NotAllowedError') {
      preferredCamera = '';
      return startCamera(meal, '');
    }
    fail(
      'Camera could not start. Check camera permissions, or type the barcode below.',
    );
  }
}
window.addEventListener('pagehide', stopCamera);
