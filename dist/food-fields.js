let unitPreference = 'g';
try {
  const saved = localStorage.getItem('dailyplate.unit');
  if (['g', 'oz', 'household'].includes(saved)) unitPreference = saved;
} catch {}

function unitSettings() {
  return `<section class="card"><h2>Portion units</h2>
 <p>Choose a default for this browser. Household measures use US cups, spoons or individual portions when available. You can switch units for each food.</p>
 <label class="field">Default unit<select id="default-unit">
 <option value="g">Grams (g)</option><option value="household">Household measures</option><option value="oz">Ounces (oz)</option>
 </select></label></section>`;
}
function bindUnits() {
  const select = $('default-unit');
  select.value = unitPreference;
  select.onchange = () => {
    unitPreference = select.value;
    try {
      localStorage.setItem('dailyplate.unit', unitPreference);
      toast('Default unit saved');
    } catch {
      toast('Unit changed for this visit only');
    }
  };
}
const unitNames = {
  mL: 'Millilitres (mL)',
  g: 'Grams (g)',
  oz: 'Ounces (oz)',
  tbsp: 'Tablespoon',
  tsp: 'Teaspoon',
};
function unitLabel(label) {
  return Object.hasOwn(unitNames, label)
    ? unitNames[label]
    : label[0].toUpperCase() + label.slice(1);
}
function portionText(food) {
  const total = fmt(C.quantity(food), 2) + ' ' + C.baseUnit(food);
  if (
    !food.unit ||
    food.unit === C.baseUnit(food) ||
    typeof food.unit !== 'string' ||
    !Number.isFinite(food.amount)
  )
    return total;
  return fmt(food.amount, 3) + ' ' + food.unit + ' (' + total + ')';
}

let catalogue, loadingFoods;
function loadFoods() {
  if (!loadingFoods)
    loadingFoods = fetch('./foods.json')
      .then((r) => {
        if (!r.ok) throw Error('Food catalogue unavailable');
        return r.json();
      })
      .then((rows) => {
        catalogue = Foods.index(rows);
      })
      .catch(() => {
        loadingFoods = null;
      });
  return loadingFoods;
}

function foodFields(food, meal) {
  return `<div class="food-search">
 <label class="field">Food name
 <input name="name" role="combobox" aria-autocomplete="list" aria-controls="food-options" aria-expanded="false" autocomplete="off" required maxlength="180" value="${esc(food.name)}" placeholder="Search or type a food, e.g. avocado"></label>
 <div id="food-options" role="listbox" aria-label="Food suggestions" hidden></div>
 <div class="form-note" role="status" id="search-note" hidden></div>
 </div>
 <div class="portion-fields">
 <label class="field">Amount<input name="amount" type="number" inputmode="decimal" required min="0.000001" step="any"></label>
 <label class="field">Unit<select name="unit"></select></label>
 <label class="field">Meal<select name="meal">${C.MEALS.map((m) => `<option ${m === meal ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
 </div>
 <label class="field" id="unit-weight" hidden><span></span>
 <input name="unitGrams" type="number" inputmode="decimal" required min="0.000001" step="any" placeholder="Use the package or a scale"></label>
 <div id="fractions" hidden>${[
   ['¼', 0.25],
   ['⅓', 1 / 3],
   ['½', 0.5],
   ['¾', 0.75],
   ['1', 1],
   ['2', 2],
 ]
   .map(
     ([text, n]) =>
       `<button type="button" data-portion="${n}">${text}</button>`,
   )
   .join('')}</div>
 <p class="form-note" id="equivalent"></p>
 <h3>Nutrition per 100 ${C.baseUnit(food)}</h3><p class="form-note" id="food-source"></p>`;
}

function bindPortions(form, food, edit, preview) {
  const { amount, unit, unitGrams } = form.elements;
  const weight = $('unit-weight');
  const options = Foods.units(food);
  const base = C.baseUnit(food);
  const custom = new Map();
  for (const [label, g] of options) {
    unit.add(
      new Option(unitLabel(label) + (g ? '' : ' · enter weight'), label),
    );
  }
  let previous =
    edit && options.has(food.unit)
      ? food.unit
      : Foods.defaultUnit(options, unitPreference);
  if (edit && !food.unit) previous = base;
  unit.value = previous;
  const existing =
    food.ml != null ||
    (food.grams !== undefined && (edit || food.unit || !food.barcode));
  let exact = existing ? Number(C.quantity(food)) : null;
  const perUnit = () => options.get(unit.value) ?? unitGrams.valueAsNumber;
  function showUnit() {
    const manual = options.get(unit.value) === null;
    weight.hidden = unitGrams.disabled = !manual;
    weight.firstElementChild.textContent = 'Grams per ' + unit.value;
    unitGrams.value = custom.get(unit.value) || '';
    $('fractions').hidden = unit.value === base;
    const value =
      exact === null ? (unit.value === base ? 100 : 1) : exact / perUnit();
    amount.value = Number.isFinite(value) ? Number(value.toFixed(5)) : 1;
  }
  function values() {
    const factor = perUnit();
    const total = exact ?? amount.valueAsNumber * factor;
    const portions = Array.isArray(food.portions) ? [...food.portions] : [];
    if (options.get(unit.value) === null && factor > 0)
      portions.push([unit.value, factor]);
    return {
      [base === 'mL' ? 'ml' : 'grams']: total,
      unit: unit.value,
      amount: total / factor,
      portions,
    };
  }
  function describe() {
    const total = C.quantity(values());
    const n = perUnit();
    $('equivalent').textContent =
      unit.value === base || !(total > 0) || !(n > 0)
        ? base === 'mL' && food.servingMl > 0
          ? `1 serving = ${fmt(food.servingMl, 2)} mL`
          : ''
        : `${fmt(total, 2)} ${base} total · 1 ${unit.value} ≈ ${fmt(n, 3)} ${base}`;
  }
  unit.onchange = () => {
    const prior = options.get(previous) ?? unitGrams.valueAsNumber;
    if (prior > 0 && amount.valueAsNumber > 0 && (edit || amountChanged))
      exact ??= amount.valueAsNumber * prior;
    else if (!edit) exact = null;
    if (!options.get(unit.value)) exact = null;
    amountChanged = true;
    previous = unit.value;
    showUnit();
    preview();
  };
  let amountChanged = !!existing;
  amount.oninput = unitGrams.oninput = () => {
    exact = null;
    amountChanged = true;
    if (!unitGrams.disabled) custom.set(unit.value, unitGrams.value);
  };
  for (const btn of $('fractions').children)
    btn.onclick = () => {
      const portion = Number(btn.dataset.portion);
      amount.value = Number(portion.toFixed(5));
      amountChanged = true;
      exact = perUnit() > 0 ? portion * perUnit() : null;
      preview();
    };
  showUnit();
  return { values, describe };
}

function bindSearch(form, pick) {
  const input = form.elements.name;
  const list = $('food-options'),
    note = $('search-note');
  const personal = [...state.favorites, ...state.entries.slice().reverse()];
  let results = [],
    active = -1;
  function hide() {
    active = -1;
    list.hidden = note.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }
  function choose(i) {
    if (results[i]) pick(results[i].food);
  }
  function update() {
    hide();
    const q = input.value.trim();
    if (q.length < 2 || document.activeElement !== input) return;
    results = Foods.search(catalogue || [], personal, q);
    if (!results.length) {
      note.textContent = catalogue
        ? 'No matches. Enter the nutrition below.'
        : loadingFoods
          ? 'Loading foods…'
          : 'Catalogue unavailable. Enter nutrition manually.';
      note.hidden = false;
      return;
    }
    list.innerHTML = results
      .map(
        (
          { food, personal },
          i,
        ) => `<div role="option" aria-selected="false" id="food-match-${i}" data-index="${i}">
   <strong>${esc(food.name)}</strong><small>${personal ? 'My foods' : 'USDA'} · ${fmt(food.kcal)} kcal / 100 ${C.baseUnit(food)}</small></div>`,
      )
      .join('');
    list.scrollTop = 0;
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }
  loadFoods().then(() => {
    if (
      form.isConnected &&
      document.activeElement === input &&
      input.value !== input.defaultValue
    )
      update();
  });
  input.addEventListener('input', update);
  input.addEventListener('blur', hide);
  list.onmousedown = (e) => e.preventDefault();
  list.onclick = (e) => {
    const option = e.target.closest('[data-index]');
    if (option) choose(+option.dataset.index);
  };
  input.onkeydown = (e) => {
    if (list.hidden || e.isComposing) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      hide();
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (active >= 0) choose(active);
      else hide();
      return;
    }
    if (!['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    if (active >= 0)
      list.children[active].setAttribute('aria-selected', 'false');
    active =
      e.key === 'ArrowDown'
        ? (active + 1) % results.length
        : active <= 0
          ? results.length - 1
          : active - 1;
    const option = list.children[active];
    option.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', option.id);
    option.scrollIntoView({ block: 'nearest' });
  };
}
