'use strict';
const C = Core,
  $ = (id) => document.getElementById(id),
  storageKey = 'dailyplate.v1';

let state = { entries: [], favorites: [] },
  storageError = false,
  view = 'today',
  day = C.dateKey(),
  stream = null,
  scanToken = 0,
  lookupToken = 0,
  toastTimer,
  filter = '';
try {
  const raw = localStorage.getItem(storageKey);
  if (raw) {
    const value = JSON.parse(raw);
    if (C.validState(value)) state = value;
    else storageError = true;
  }
} catch {
  storageError = true;
}
function save(next) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
    state = next;
    storageError = false;
    return true;
  } catch {
    toast('Could not save. Check browser storage and try again.');
    return false;
  }
}
function toast(s) {
  $('toast').textContent = s;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3600);
}
function esc(s) {
  return String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
}
const fmt = (n, d = 0) =>
  Number(n).toLocaleString(undefined, { maximumFractionDigits: d });
const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  Date.now() + '-' + Math.random().toString(36).slice(2);
const pretty = (
  d,
  options = { weekday: 'long', month: 'long', day: 'numeric' },
) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, options);
const dayEntries = (d = day) => state.entries.filter((e) => e.date === d);
const isFav = (e) =>
  state.favorites.some(
    (f) =>
      f.name === e.name &&
      String(f.barcode || '') === String(e.barcode || '') &&
      C.KEYS.every((k) => Number(f[k]) === Number(e[k])),
  );

function openView(v) {
  if (!nav.some((n) => n[0] === v)) return;
  view = v;
  filter = '';
  render();
  window.scrollTo(0, 0);
}
function heading(title, sub = '') {
  return (
    '<div class="page-head"><div><h1>' +
    esc(title) +
    '</h1><p>' +
    esc(sub) +
    '</p></div></div>'
  );
}
function foodRow(e) {
  const s = C.scaled(e);
  return (
    '<div class="food-row"><button class="food-edit" data-edit="' +
    esc(e.id) +
    '"><div class="food-name">' +
    esc(e.name) +
    '</div><div class="food-meta">' +
    esc(portionText(e)) +
    ' · ' +
    fmt(s.protein, 1) +
    ' g P · ' +
    fmt(s.carbs, 1) +
    ' g C · ' +
    fmt(s.fat, 1) +
    ' g F</div></button><div class="meal-kcal"><b>' +
    fmt(s.kcal) +
    '</b> kcal</div><button class="icon-btn ' +
    (isFav(e) ? 'star-on' : '') +
    '" data-star="' +
    esc(e.id) +
    '" aria-label="' +
    (isFav(e) ? 'Remove from favourites' : 'Save to favourites') +
    '">' +
    (isFav(e) ? '★' : '☆') +
    '</button></div>'
  );
}

function history() {
  const dates = [...new Set(state.entries.map((e) => e.date))].sort().reverse();
  return (
    heading('History', 'Your food journal over time') +
    '<div class="card"><div class="section-title"><h2>Daily overview</h2><span class="mini-label">' +
    dates.length +
    ' days</span></div>' +
    (dates.length
      ? dates
          .map((d) => {
            const es = dayEntries(d),
              t = C.totals(es);
            return (
              '<button class="history-row" data-date="' +
              d +
              '"><span><strong>' +
              esc(
                pretty(d, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                }),
              ) +
              '</strong><small>' +
              es.length +
              ' foods · ' +
              fmt(t.protein, 1) +
              ' g P · ' +
              fmt(t.carbs, 1) +
              ' g C · ' +
              fmt(t.fat, 1) +
              ' g F</small></span><span class="metrics"><strong>' +
              fmt(t.kcal) +
              ' kcal</strong><small>View day ›</small></span></button>'
            );
          })
          .join('')
      : '<div class="empty-card"><span class="empty-symbol">▥</span><h3>No history yet</h3><p>Logged days will appear here automatically.</p><button class="btn soft" data-view="today">Open journal</button></div>') +
    '</div>'
  );
}
function favItems() {
  let foods = state.favorites.filter((f) =>
    f.name.toLowerCase().includes(filter.toLowerCase()),
  );
  return foods.length
    ? foods
        .map(
          (f) =>
            '<div class="card fav-card"><div class="food-main"><div class="food-name">' +
            esc(f.name) +
            '</div><div class="food-meta">' +
            fmt(f.kcal) +
            ' kcal · ' +
            fmt(f.protein, 1) +
            ' g P · ' +
            fmt(f.carbs, 1) +
            ' g C · ' +
            fmt(f.fat, 1) +
            ' g F / 100 g</div></div><button class="btn soft" data-use="' +
            esc(f.id) +
            '">+ Log</button><button class="icon-btn" data-removefav="' +
            esc(f.id) +
            '" aria-label="Remove favourite">×</button></div>',
        )
        .join('')
    : '<div class="card empty-card"><span class="empty-symbol">♡</span><h3>' +
        (filter ? 'No matching foods' : 'No favourites yet') +
        '</h3><p>' +
        (filter
          ? 'Try another search.'
          : 'Save a food when logging it, or star a journal entry.') +
        '</p></div>';
}
function favorites() {
  return (
    heading('Favourites', 'Quickly log the foods you often eat') +
    '<input class="search" id="fav-search" type="search" placeholder="Search favourites" aria-label="Search favourites" value="' +
    esc(filter) +
    '"><div class="fav-list" id="fav-list">' +
    favItems() +
    '</div>'
  );
}
function settings() {
  return (
    heading('Settings', 'Manage your journal and data') +
    '<div class="settings-list">' +
    goalSettings() +
    unitSettings() +
    '<div class="card"><h2>Appearance</h2><button class="btn secondary" id="choose-theme">Choose theme</button></div><div class="card"><h2>Install Dailyplate</h2><p>On iPhone, open this site in Safari, tap Share, then Add to Home Screen. On Android, use your browser menu and choose Install app or Add to Home Screen.</p></div><div class="card"><h2>Data & backup</h2><p>This browser stores your entries, favourites and macro goal. Backups include all three. Export a backup before clearing browser data.</p><button class="btn secondary" data-export>Export backup</button><button class="btn secondary" data-import>Restore backup</button><input id="import-file" type="file" accept="application/json,.json" hidden></div><div class="card"><h2>Food database</h2><p>Offline search includes your foods and estimates from <a href="https://fdc.nal.usda.gov/download-datasets/" target="_blank" rel="noopener">USDA FoodData Central</a>. Cup and spoon weights depend on the food and preparation. Use a scale for greater precision.</p><p>Barcode nutrition data comes from <a href="https://world.openfoodfacts.org/" target="_blank" rel="noopener">Open Food Facts</a>, a community-maintained database. Verify nutrition against the product label. Barcode lookups require internet access. Food diary entries stay on your device.</p><p class="small">Database licensed under ODbL. Product information may be incomplete.</p></div></div>'
  );
}
function render() {
  renderNav();
  $('main').innerHTML =
    (storageError
      ? '<p class="message error">Saved data could not be read. Check browser storage before adding entries.</p>'
      : '') + { today, history, favorites, settings }[view]();
  if ($('default-unit')) bindUnits();
  if ($('edit-goal')) $('edit-goal').onclick = editGoal;
  if ($('choose-theme')) $('choose-theme').onclick = appearance;
  showPlate();
  if ($('day-picker')?.showPicker)
    $('day-picker').onclick = (e) => {
      try {
        e.preventDefault();
        e.target.showPicker();
      } catch {}
    };
  if ($('day-picker'))
    $('day-picker').onchange = (e) => {
      if (e.target.value) {
        day = e.target.value;
        render();
      }
    };
  if ($('fav-search'))
    $('fav-search').oninput = (e) => {
      filter = e.target.value;
      $('fav-list').innerHTML = favItems();
    };
  if ($('import-file')) $('import-file').onchange = importData;
}
function defaultMeal() {
  const h = new Date().getHours();
  return h < 11 ? 'Breakfast' : h < 15 ? 'Lunch' : h < 21 ? 'Dinner' : 'Snacks';
}
function stopCamera() {
  scanToken++;
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
}
function cancelLookup() {
  lookupToken++;
}
function closeModal() {
  stopCamera();
  cancelLookup();
  if ($('modal').open) $('modal').close();
}
$('modal').addEventListener('close', () => {
  stopCamera();
  cancelLookup();
});
$('modal').addEventListener('click', (e) => {
  if (e.target === $('modal')) {
    const r = $('modal').getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      closeModal();
  }
});
function modal(title, body) {
  stopCamera();
  cancelLookup();
  $('modal-content').innerHTML =
    '<div class="modal-head"><h2 id="dialog-title">' +
    esc(title) +
    '</h2><button class="modal-close" data-close aria-label="Close">×</button></div>' +
    body;
  if (!$('modal').open) $('modal').showModal();
}
function foodForm(initial = {}, meal = defaultMeal(), edit = false) {
  const e = {
      name: '',
      kcal: '',
      protein: '',
      carbs: '',
      fat: '',
      ...initial,
    },
    selected = e.meal || meal;
  modal(
    edit ? 'Edit food' : 'Add food',
    '<form id="food-form">' +
      foodFields(e, selected) +
      '<div class="form-grid">' +
      [
        ['kcal', 'Calories (kcal)'],
        ['protein', 'Protein (g)'],
        ['carbs', 'Carbohydrates (g)'],
        ['fat', 'Fat (g)'],
      ]
        .map(
          ([k, n]) =>
            '<label class="field">' +
            n +
            '<input type="number" inputmode="decimal" name="' +
            k +
            '" required min="0" step="any" value="' +
            esc(e[k]) +
            '" placeholder="0"></label>',
        )
        .join('') +
      '</div><div class="nutrition-preview" id="preview">Enter nutrition to see totals.</div><label style="display:flex;align-items:center;gap:8px;font-size:14px"><input type="checkbox" name="favorite" ' +
      (isFav(e) ? 'checked' : '') +
      '> Save to favourites</label>' +
      (e.barcode
        ? '<p class="form-note" id="food-barcode">Barcode: ' +
          esc(e.barcode) +
          '</p>'
        : '') +
      '<div class="modal-actions">' +
      (edit
        ? '<button type="button" class="btn danger" id="delete-food">Delete</button>'
        : '<button type="button" class="btn secondary" data-close>Cancel</button>') +
      '<button type="submit" class="btn">' +
      (edit ? 'Save changes' : 'Log food') +
      '</button></div></form>',
  );
  const form = $('food-form');
  const manual = 'Enter values per 100 g from the nutrition label.';
  $('food-source').textContent = e.source
    ? e.source + ' · Editable values'
    : manual;
  let portion = bindPortions(form, e, edit, preview);
  bindSearch(form, (food) => {
    // Use only food data. Keep the selected meal and the edited entry's identity.
    const { id, date, meal: oldMeal, ...picked } = food;
    if (edit) Object.assign(picked, { id: e.id, date: e.date });
    foodForm(picked, form.elements.meal.value, edit);
    if (matchMedia('(pointer: fine)').matches) {
      $('food-form').elements.amount.focus({ preventScroll: true });
      $('food-form').elements.amount.select();
    }
  });
  if (e.source && !edit)
    form.elements.name.addEventListener(
      'input',
      () => {
        for (const k of C.KEYS) form.elements[k].value = '';
        for (const k of [
          'source',
          'barcode',
          'fdcId',
          'portions',
          'grams',
          'unit',
          'amount',
        ])
          delete e[k];
        $('food-source').textContent = manual;
        $('food-barcode')?.remove();
        form.elements.favorite.checked = false;
        form.elements.unit.replaceChildren();
        portion = bindPortions(form, e, false, preview);
      },
      { once: true },
    );
  $('modal').scrollTop = 0;
  function values() {
    const f = new FormData(form);
    return {
      ...e,
      name: String(f.get('name')).trim(),
      ...portion.values(),
      meal: f.get('meal'),
      ...Object.fromEntries(C.KEYS.map((k) => [k, String(f.get(k))])),
    };
  }
  const otherFoods = state.goal
    ? dayEntries().filter((item) => !edit || item.id !== e.id)
    : [];
  function preview() {
    portion.describe();
    const v = values();
    $('preview').textContent = C.isValidEntry({ ...v, name: v.name || 'Food' })
      ? (() => {
          const x = C.scaled(v);
          return (
            fmt(x.kcal) +
            ' kcal · ' +
            fmt(x.protein, 1) +
            ' g P · ' +
            fmt(x.carbs, 1) +
            ' g C · ' +
            fmt(x.fat, 1) +
            ' g F' +
            (state.goal ? goalPreview([...otherFoods, v]) : '')
          );
        })()
      : 'Enter nutrition to see totals.';
  }
  form.oninput = preview;
  preview();
  form.onsubmit = (ev) => {
    ev.preventDefault();
    let entry = values();
    if (!C.isValidEntry(entry)) return;
    entry = {
      ...entry,
      id: edit ? e.id : uid(),
      date: edit ? e.date : day,
      grams: Number(entry.grams),
      ...Object.fromEntries(C.KEYS.map((k) => [k, Number(entry[k])])),
    };
    let favorites = state.favorites;
    if (form.elements.favorite.checked && !isFav(entry)) {
      favorites = [...favorites, { ...entry, id: uid() }];
    }
    if (save({ ...state, entries: C.put(state.entries, entry), favorites })) {
      closeModal();
      view = 'today';
      day = entry.date;
      render();
      if (!edit) $('plate')?.setAttribute('data-toss', '');
      toast(edit ? 'Food updated' : 'Food logged');
    }
  };
  if (edit)
    $('delete-food').onclick = () => {
      if (confirm('Delete this food entry?')) {
        if (
          save({
            ...state,
            entries: state.entries.filter((x) => x.id !== e.id),
          })
        ) {
          closeModal();
          render();
          toast('Food deleted');
        }
      }
    };
}
function scanDialog(meal = defaultMeal(), autostart = true) {
  modal(
    'Scan barcode',
    '<div class="scanner-box"><video id="video" playsinline muted autoplay></video><div class="scan-guide"></div><div id="scanner-placeholder" class="scanner-placeholder">Use your camera to scan a food barcode.</div></div><button class="btn secondary" id="start-camera" style="width:100%;margin:12px 0">Start camera</button><p class="message" id="scan-message" role="status">Position the barcode horizontally in good light.</p><form id="barcode-form"><div class="scan-input"><label class="field">Barcode number<input name="barcode" inputmode="numeric" pattern="[0-9]{8,14}" required placeholder="Enter barcode"></label><button class="btn" type="submit">Look up</button></div></form><p class="form-note">If a product is missing, you can enter it manually.</p><button class="btn secondary" style="width:100%" id="scan-manual">Enter food manually</button>',
  );
  $('start-camera').onclick = () => startCamera(meal);
  $('scan-manual').onclick = () =>
    foodForm({ barcode: $('barcode-form').elements.barcode.value }, meal);
  $('barcode-form').onsubmit = (e) => {
    e.preventDefault();
    lookup($('barcode-form').elements.barcode.value, meal);
  };
  if (autostart) startCamera(meal);
}
async function startCamera(meal) {
  stopCamera();
  const token = scanToken;
  const msg = $('scan-message'),
    btn = $('start-camera'),
    video = $('video');
  if (!navigator.mediaDevices?.getUserMedia) {
    msg.textContent =
      'Camera access is unavailable. Open the app over HTTPS or enter the barcode below.';
    return;
  }
  btn.disabled = true;
  msg.textContent = 'Requesting camera access…';
  let camera;
  try {
    camera = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    if (token !== scanToken) {
      camera.getTracks().forEach((t) => t.stop());
      return;
    }
    stream = camera;
    video.srcObject = stream;
    await video.play();
    if (token !== scanToken) return;
    $('scanner-placeholder').classList.add('hidden');
    btn.textContent = 'Camera active';
    msg.textContent = 'Align the barcode within the frame.';
    let detector = null;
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
      matches = 0;
    async function tick() {
      if (token !== scanToken) return;
      let code = null;
      if (detector) {
        try {
          const results = await detector.detect(video);
          code = results.find((x) => /^\d{8,14}$/.test(x.rawValue))?.rawValue;
        } catch {
          detector = null;
        }
      }
      if (!code) {
        try {
          code = BarcodeFallback.scanFrame(video, canvas);
        } catch {}
      }
      if (token !== scanToken) return;
      if (code && code === last) matches++;
      else {
        last = code;
        matches = 1;
      }
      if (code && matches >= 2) {
        $('barcode-form').elements.barcode.value = code;
        lookup(code, meal);
        return;
      }
      setTimeout(tick, 180);
    }
    tick();
  } catch (err) {
    if (token !== scanToken) return;
    stopCamera();
    btn.disabled = false;
    msg.textContent =
      'Camera could not start. Check camera permissions, or type the barcode below.';
  }
}
async function lookup(code, meal) {
  code = String(code).trim();
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) {
    $('scan-message').textContent = 'Enter an 8, 12, 13 or 14-digit barcode.';
    return;
  }
  stopCamera();
  const cached = [...state.favorites, ...state.entries]
    .reverse()
    .find((e) => String(e.barcode) === code && C.isValidEntry(e));
  if (cached) {
    const { id, date, meal: oldMeal, ...food } = cached;
    foodForm(food, meal);
    return;
  }
  const token = ++lookupToken,
    msg = $('scan-message'),
    btn = $('barcode-form').querySelector('button');
  btn.disabled = true;
  $('start-camera').disabled = true;
  msg.textContent = 'Looking up product…';
  try {
    const r = await fetch(
      'https://world.openfoodfacts.org/api/v2/product/' +
        encodeURIComponent(code) +
        '.json?fields=code,product_name,product_name_en,brands,nutriments',
      { signal: AbortSignal.timeout(12000) },
    );
    if (token !== lookupToken) return;
    if (!r.ok && r.status !== 404) throw Error('Lookup failed');
    const result = await r.json();
    if (token !== lookupToken) return;
    const food = C.fromProduct(result, code);
    if (food) {
      foodForm(food, meal);
      return;
    }
    msg.textContent =
      'Product not found. You can enter its nutrition manually.';
  } catch {
    if (token === lookupToken)
      msg.textContent =
        'Could not reach Open Food Facts. Check internet access or enter food manually.';
  } finally {
    if (token === lookupToken) {
      btn.disabled = false;
      $('start-camera').disabled = false;
      $('start-camera').textContent = 'Restart camera';
    }
  }
}
function toggleFav(e) {
  const existing = state.favorites.find(
    (f) =>
      f.name === e.name &&
      String(f.barcode || '') === String(e.barcode || '') &&
      C.KEYS.every((k) => Number(f[k]) === Number(e[k])),
  );
  if (
    save({
      ...state,
      favorites: existing
        ? state.favorites.filter((f) => f.id !== existing.id)
        : [...state.favorites, { ...e, id: uid() }],
    })
  ) {
    render();
    toast(existing ? 'Favourite removed' : 'Saved to favourites');
  }
}
function exportData() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dailyplate-backup-' + C.dateKey() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
async function importData(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!C.validState(data)) throw Error('Invalid backup');
    if (
      confirm(
        'Replace your entries, favourites and macro goal with this backup?',
      ) &&
      save(data)
    ) {
      render();
      toast('Backup restored');
    }
  } catch {
    toast('This is not a valid Dailyplate backup.');
  }
  e.target.value = '';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest(
    'button[data-view],button[data-day],button[data-today],button[data-date],button[data-add],button[data-scan],button[data-close],button[data-edit],button[data-star],button[data-use],button[data-removefav],button[data-export],button[data-import]',
  );
  if (!b) return;
  const a = b.dataset;
  if (a.view) openView(a.view);
  else if (a.day) {
    day = C.shiftDate(day, Number(a.day));
    render();
  } else if ('today' in a) {
    day = C.dateKey();
    render();
  } else if (a.date) {
    day = a.date;
    openView('today');
  } else if ('add' in a) foodForm({}, a.add || defaultMeal());
  else if ('scan' in a) scanDialog();
  else if ('close' in a) closeModal();
  else if (a.edit) {
    const f = state.entries.find((x) => x.id === a.edit);
    if (f) foodForm(f, f.meal, true);
  } else if (a.star) {
    const f = state.entries.find((x) => x.id === a.star);
    if (f) toggleFav(f);
  } else if (a.use) {
    const f = state.favorites.find((x) => x.id === a.use);
    if (f) {
      const { id, date, meal, ...food } = f;
      foodForm(food, defaultMeal());
    }
  } else if (a.removefav) {
    if (
      save({
        ...state,
        favorites: state.favorites.filter((f) => f.id !== a.removefav),
      })
    ) {
      render();
      toast('Favourite removed');
    }
  } else if ('export' in a) exportData();
  else if ('import' in a) $('import-file').click();
});
document.querySelector('.brand').addEventListener('click', (e) => {
  e.preventDefault();
  day = C.dateKey();
  openView('today');
});
$('themes').onclick = appearance;
render();
if ('serviceWorker' in navigator)
  navigator.serviceWorker.register('./sw.js?v=4').catch(() => {});
