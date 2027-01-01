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
  const weekStart = C.shiftDate(day, -6);
  const macros = [
    ['protein', 'Protein'],
    ['carbs', 'Carbs'],
    ['fat', 'Fat'],
  ];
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
 <div class="macros">${macros.map(([key, label]) => `<div><span><i class="${key}"></i>${label}</span><b>${fmt(t[key], 1)}</b> g</div>`).join('')}</div></div>
 <div class="orbits"></div>
 <button id="plate" aria-label="Toss the 3D breakfast" title="Toss the breakfast" disabled>
 <img src="breakfast.webp" alt="" draggable="false">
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
 <img src="${m.toLowerCase()}.svg" width="56" height="56" alt="">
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
             `<button class="history-row" data-use="${esc(f.id)}"><span><strong>${esc(f.name)}</strong><small>${fmt(f.kcal)} kcal / 100 g</small></span><span class="add-small">${icon('add')}</span></button>`,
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
    plateModule ??= import('./plate.js').catch(() => null);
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
