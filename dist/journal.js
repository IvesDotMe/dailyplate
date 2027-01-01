const nav = [
  ['today', 'Journal'],
  ['history', 'History'],
  ['favorites', 'Favourites'],
  ['settings', 'Settings'],
];
function renderNav() {
  const links = nav.map(
    ([v, n]) =>
      `<button class="nav-item" data-view="${v}" ${v === view ? 'aria-current="page"' : ''}>${icon(v)}${n}</button>`,
  );
  $('desktop-nav').innerHTML = links.slice(0, 3).join('');
  $('mobile-nav').innerHTML = links.join('');
  $('settings-top').innerHTML = icon('settings', 21);
  $('themes').innerHTML = icon('sun', 22) + icon('moon', 21);
}
function appearance() {
  const buttons = (items, type, current) =>
    Object.entries(items)
      .map(
        ([key, label]) =>
          `<button data-${type}="${key}" aria-pressed="${current === key}">${type === 'mode' ? icon(key === 'light' ? 'sun' : key === 'dark' ? 'moon' : 'system') : '<i></i>'}${label}</button>`,
      )
      .join('');
  modal(
    'Appearance',
    `<h3>Brightness</h3><div class="choices">${buttons(modes, 'mode', mode)}</div>
 <h3>Colour</h3><div class="choices">${buttons(palettes, 'palette', palette)}</div>`,
  );
  document.querySelectorAll('.choices button').forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.mode) mode = b.dataset.mode;
        else palette = b.dataset.palette;
        applyAppearance();
        for (const sibling of b.parentElement.children)
          sibling.setAttribute('aria-pressed', sibling === b);
        try {
          localStorage.setItem(
            'dailyplate.appearance',
            JSON.stringify({ mode, palette }),
          );
        } catch {
          toast('Appearance changed for this visit only');
        }
      }),
  );
}
function weekChart() {
  const dates = Array.from({ length: 7 }, (_, i) => C.shiftDate(day, i - 6));
  const totals = dates.map((d) => C.totals(dayEntries(d)).kcal);
  const max = Math.max(1, ...totals);
  return `<div class="week">${dates
    .map((d, i) => {
      const label = pretty(d) + ', ' + fmt(totals[i]) + ' kcal';
      return `<button class="week-day ${day === d ? 'current' : ''}" data-date="${d}" aria-label="${label}" title="${label}">
 <span class="week-track"><span class="week-bar" style="height:${(100 * totals[i]) / max}%"></span></span>
 ${pretty(d, { weekday: 'short' })}</button>`;
    })
    .join('')}</div>`;
}
function today() {
  const entries = dayEntries(),
    t = C.totals(entries),
    now = C.dateKey();
  const label =
    day === now
      ? 'Today'
      : day === C.shiftDate(now, -1)
        ? 'Yesterday'
        : day === C.shiftDate(now, 1)
          ? 'Tomorrow'
          : pretty(day, { weekday: 'long' });
  const date = pretty(day, { month: 'short', day: 'numeric', year: 'numeric' });
  const keto = goalName(state.goal) === 'Keto';
  const weekStart = C.shiftDate(day, -6);
  return `<div class="journal">
 <div class="date-head"><h1>${label}</h1>
 <div class="date-controls">
 <button data-day="-1" aria-label="Previous day">${icon('prev', 17)}</button>
 <label>${icon('calendar', 16)}${date}<input type="date" id="day-picker" aria-label="Choose date" value="${day}"></label>
 <button data-day="1" aria-label="Next day">${icon('next', 17)}</button>
 </div>${day !== now ? '<button class="link" data-today>Today</button>' : ''}</div>
 <div class="quick"><button class="btn secondary" data-scan>${icon('scan')} Scan barcode</button><button class="btn" data-add>${icon('add')} Add food</button></div>
 <section class="summary" aria-label="Daily nutrition">
 <div class="numbers"><div class="summary-head">${icon('fire', 21)} Calories logged</div>
 <div class="energy ${t.kcal >= 999.5 ? 'long' : ''}"><strong>${fmt(t.kcal)}</strong> kcal</div>
 ${macroSummary(t)}</div>
 <div class="orbits"></div>
 <button id="plate" data-keto="${keto}" aria-label="Toss the 3D breakfast" title="Toss the breakfast" disabled>
 <img src="${keto ? 'keto.webp' : 'breakfast.webp'}" alt="" draggable="false">
 </button>
 <svg class="sparks" width="400" height="240" viewBox="0 0 400 240" fill="none" aria-hidden="true">
 <path fill="#ffda78" d="M38 38q1 16 12 17-11 1-12 16-1-15-12-16 11-1 12-17M365 160q1 14 11 15-10 1-11 15-1-14-11-15 10-1 11-15"/>
 <path fill="#fff8cb" d="M55 26q1 8 6 9-5 1-6 9-1-8-6-9 5-1 6-9M381 145q1 8 6 9-5 1-6 9-1-8-6-9 5-1 6-9"/>
 <path stroke="#ffda78" stroke-width="3.3" stroke-linecap="round" d="m344 53 5-13m6 22 14-9m-10 21 11 1M36 177l-12 4m19 6-6 12"/>
 </svg>
 </section></div>
 <div class="dashboard"><section><div class="section-title"><h2>Meals</h2><span>${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}</span></div>
 ${C.MEALS.map((m, i) => {
   const foods = entries.filter((e) => e.meal === m);
   return `<article class="card meal-card"><div class="meal-head">
 <img src="${m.toLowerCase()}.svg?v=5" width="56" height="56" alt="">
 <div class="meal-title"><h3>${m}</h3><p>${foods.length ? foods.length + (foods.length === 1 ? ' food' : ' foods') : 'Nothing logged'}</p></div>
 <div class="meal-kcal"><b>${fmt(C.totals(foods).kcal)}</b> kcal</div>
 <button class="add-small" data-add="${m}" aria-label="Add food to ${m}">${icon('add')}</button>
 </div>${foods.map(foodRow).join('')}</article>`;
 }).join('')}</section>
 <aside><div class="section-title"><h2>Last 7 days</h2><button class="link" data-view="history">History ${icon('next', 15)}</button></div>
 <div class="card chart"><div class="chart-head">Daily average <div><b>${fmt(C.totals(state.entries.filter((e) => e.date <= day && e.date >= weekStart)).kcal / 7)}</b> kcal</div></div>${weekChart()}</div>
 <div class="section-title"><h2>Favourites</h2><button class="link" data-view="favorites">View all ${icon('next', 15)}</button></div>
 ${
   state.favorites.length
     ? `<div class="card recent">${state.favorites
         .slice(-4)
         .reverse()
         .map(
           (f) =>
             `<button class="history-row" data-use="${esc(f.id)}"><span><strong>${esc(f.name)}</strong><small>${fmt(f.kcal)} kcal / 100 ${C.baseUnit(f)}</small></span><span class="add-small">${icon('add')}</span></button>`,
         )
         .join('')}</div>`
     : `<div class="card hint">${icon('favorites', 28)}<p>Star foods you eat often to add them again in seconds.</p></div>`
 }
 </aside></div><footer>${icon('lock', 15)} Stored in this browser</footer>`;
}
// Preserve one WebGL context while switching days or views.
let plateModule;
function showPlate() {
  const host = $('plate');
  if (!host || reduced.matches || navigator.connection?.saveData) return;
  function load() {
    if (!host.isConnected || reduced.matches) return;
    plateModule ??= import('./plate.js?v=5').catch(() => null);
    plateModule.then((m) => {
      if (m && host.isConnected && !reduced.matches) m.mount(host);
    });
  }
  if (!plateModule && 'requestIdleCallback' in window)
    requestIdleCallback(load, { timeout: 1200 });
  else load();
}
reduced.addEventListener('change', () => {
  if (view === 'today') render();
});

const macroNames = { fat: 'Fat', protein: 'Protein', carbs: 'Carbs' };

function goalName(goal) {
  if (!goal) return 'Off';
  return C.MACROS.every((key) => goal[key] === C.KETO[key]) ? 'Keto' : 'Custom';
}

function splitText(split) {
  return C.goalOrder(state.goal)
    .map((key) => fmt(split[key], 1) + '% ' + macroNames[key].toLowerCase())
    .join(' · ');
}

function goalSettings() {
  const goal = state.goal;
  return `<section class="card">
 <h2>Macro goals</h2>
 <p>${goal ? `<strong>${goalName(goal)}</strong> · ${splitText(goal)}` : 'Choose Keto or set your own split of calories from fat, protein and carbs.'}</p>
 <button class="btn secondary" id="edit-goal">${goal ? 'Edit goal' : 'Set goal'}</button>
 </section>`;
}

function editGoal() {
  const current = goalName(state.goal);
  modal(
    'Macro goals',
    `<form id="goal-form">
 <div class="choices" role="group" aria-label="Macro goal">
 ${['Off', 'Keto', 'Custom'].map((name) => `<button type="button" data-goal="${name}" aria-pressed="${current === name}">${name}</button>`).join('')}
 </div>
 <p class="form-note" id="goal-help"></p>
 <fieldset id="goal-fields">
 <legend>Share of macro calories</legend>
 <div class="goal-inputs">${C.MACROS.map(
   (key) => `<label class="field"><i class="${key}"></i>${macroNames[key]} (%)
 <input name="${key}" type="number" required min="0" max="100" step="1" inputmode="numeric" value="${state.goal?.[key] ?? ''}"></label>`,
 ).join('')}</div>
 <div class="goal-strip" aria-hidden="true">${C.MACROS.map((key) => `<i class="${key}"></i>`).join('')}</div>
 <p id="goal-total" role="status"></p>
 <p class="form-note">Dailyplate estimates calorie shares using 9 kcal per gram of fat and 4 per gram of protein or carbs. It uses carbs as logged, so the estimate may differ from the label.</p>
 </fieldset>
 <p class="message" role="alert" id="goal-error" hidden></p>
 <div class="modal-actions"><button type="button" class="btn secondary" data-close>Cancel</button><button class="btn" type="submit">Save goal</button></div>
 </form>`,
  );
  const form = $('goal-form'),
    fields = $('goal-fields'),
    submit = form.querySelector('[type=submit]');
  const inputs = C.MACROS.map((key) => form.elements[key]);
  const draft = () =>
    Object.fromEntries(
      inputs.map((input) => [input.name, input.valueAsNumber]),
    );
  let selected = current;
  let custom = state.goal;
  function update() {
    const values = draft();
    const total = inputs.reduce((sum, input) => sum + input.valueAsNumber, 0);
    const valid = C.validGoal(values);
    submit.disabled = selected !== 'Off' && !valid;
    $('goal-total').textContent = valid
      ? 'Total 100%'
      : inputs.every((input) => input.validity.valid) && Number.isFinite(total)
        ? `Total ${total}%. Adjust the split to reach 100%.`
        : 'Enter whole percentages from 0 to 100.';
    for (const key of C.MACROS)
      form.querySelector('.goal-strip .' + key).style.width =
        Math.min(100, Math.max(0, values[key] || 0)) + '%';
  }
  function select(name) {
    if (
      selected === 'Custom' ||
      (selected === 'Keto' && !custom && name === 'Custom')
    )
      custom = draft();
    selected = name;
    for (const b of form.querySelectorAll('[data-goal]'))
      b.setAttribute('aria-pressed', b.dataset.goal === name);
    fields.hidden = fields.disabled = name === 'Off';
    $('goal-help').textContent = {
      Off: 'Show grams and calories without comparing them to a goal.',
      Keto: 'This preset puts fat first. Choose Custom to adjust the percentages.',
      Custom: 'Your largest target appears first in the journal.',
    }[name];
    const values = name === 'Keto' ? C.KETO : custom;
    for (const input of inputs) {
      input.readOnly = name === 'Keto';
      const value = values?.[input.name];
      input.value = Number.isFinite(value) ? value : '';
    }
    update();
  }
  for (const button of form.querySelectorAll('[data-goal]'))
    button.onclick = () => select(button.dataset.goal);
  form.oninput = update;
  select(current);
  form.onsubmit = (event) => {
    event.preventDefault();
    const goal = selected === 'Off' ? null : draft();
    if (goal && !C.validGoal(goal)) return;
    if (storageError || !save({ ...state, goal })) {
      $('goal-error').hidden = false;
      $('goal-error').textContent =
        'Could not save this goal. Check your browser storage.';
      return;
    }
    closeModal();
    render();
    $('edit-goal')?.focus({ preventScroll: true });
    toast(goal ? goalName(goal) + ' goal saved' : 'Macro goals off');
  };
}

function goalPreview(entries) {
  const projected = C.macroShares(C.totals(entries));
  return projected ? '\nDay with this food · ' + splitText(projected) : '';
}

function macroSummary(totals) {
  const goal = state.goal;
  const shares = goal && C.macroShares(totals);
  const header = goal
    ? `<div class="goal-heading">
 <button id="edit-goal" aria-label="Edit ${goalName(goal)} goal">${goalName(goal)} goal ${icon('next', 14)}</button>
 <span>Calorie share / target</span>
 </div>`
    : '';
  return (
    header +
    `<div class="macros${goal ? ' with-goal' : ''}">${C.goalOrder(goal)
      .map((key) => {
        const comparison = goal
          ? `<div class="share-track" aria-hidden="true"><i class="${key}" style="width:${shares?.[key] ?? 0}%"></i><em style="left:${goal[key]}%"></em></div>
 <small>${shares ? fmt(shares[key], 1) + '%' : '—'} / ${goal[key]}%</small>`
          : '';
        return `<div><span><i class="${key}"></i>${macroNames[key]}</span><b>${fmt(totals[key], 1)}</b> g${comparison}</div>`;
      })
      .join('')}</div>`
  );
}
