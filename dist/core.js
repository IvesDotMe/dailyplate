(function (root) {
  const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
  const KEYS = ['kcal', 'protein', 'carbs', 'fat'];
  function dateKey(d = new Date()) {
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  }
  function shiftDate(key, offset) {
    const [y, m, d] = key.split('-').map(Number);
    return dateKey(new Date(y, m - 1, d + offset, 12));
  }
  function baseUnit(entry) {
    return entry.ml != null ? 'mL' : 'g';
  }
  function quantity(entry) {
    return entry.ml ?? entry.grams;
  }
  function scaled(entry) {
    return Object.fromEntries(
      KEYS.map((k) => [k, (Number(entry[k]) * Number(quantity(entry))) / 100]),
    );
  }
  function totals(entries) {
    return entries.reduce(
      (a, e) => {
        const s = scaled(e);
        KEYS.forEach((k) => (a[k] += s[k]));
        return a;
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
  }
  function fromProduct(data, barcode) {
    if (data.status !== 1 || !data.product) return null;
    const p = data.product,
      n = p.nutriments || {};
    const number = (v) =>
      v === undefined ||
      v === null ||
      v === '' ||
      !Number.isFinite(Number(v)) ||
      Number(v) < 0
        ? ''
        : Number(v);
    let kcal = number(n['energy-kcal_100g']);
    if (kcal === '' && number(n.energy_100g) !== '')
      kcal = Math.round((Number(n.energy_100g) / 4.184) * 10) / 10;
    // Open Food Facts also uses *_100g keys for nutrition per 100 mL.
    const serving =
      p.serving_quantity_unit === 'ml' && number(p.serving_quantity) > 0
        ? Number(p.serving_quantity)
        : null;
    return {
      name: [p.product_name_en || p.product_name || 'Unnamed product', p.brands]
        .filter(Boolean)
        .join(' · '),
      barcode: String(barcode),
      ...(p.nutrition_data_per === '100ml'
        ? { ml: serving || 100, servingMl: serving }
        : { grams: 100 }),
      kcal,
      protein: number(n.proteins_100g),
      carbs: number(n.carbohydrates_100g),
      fat: number(n.fat_100g),
      source: 'Open Food Facts',
    };
  }
  function isValidEntry(e) {
    return (
      e &&
      typeof e.name === 'string' &&
      e.name.trim() &&
      (e.ml == null || e.grams == null) &&
      Number(quantity(e)) > 0 &&
      Number.isFinite(Number(quantity(e))) &&
      KEYS.every(
        (k) =>
          e[k] !== '' &&
          e[k] !== null &&
          e[k] !== undefined &&
          Number.isFinite(Number(e[k])) &&
          Number(e[k]) >= 0,
      )
    );
  }
  function validState(s) {
    return (
      s &&
      (s.goal == null || validGoal(s.goal)) &&
      Array.isArray(s.entries) &&
      Array.isArray(s.favorites) &&
      s.entries.every(
        (e) =>
          isValidEntry(e) &&
          typeof e.id === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(e.date) &&
          MEALS.includes(e.meal),
      ) &&
      s.favorites.every((e) => isValidEntry(e) && typeof e.id === 'string')
    );
  }
  function put(list, item) {
    return list.some((e) => e.id === item.id)
      ? list.map((e) => (e.id === item.id ? item : e))
      : [...list, item];
  }
  function validBarcode(s) {
    if (!/^\d{8}$|^\d{12,14}$/.test(s)) return false;
    const a = s.split('').map(Number),
      check = a.pop();
    return (
      (10 -
        (a.reverse().reduce((sum, v, i) => sum + v * (i % 2 === 0 ? 3 : 1), 0) %
          10)) %
        10 ===
      check
    );
  }
  const KETO = Object.freeze({ fat: 75, protein: 20, carbs: 5 });
  const MACROS = Object.keys(KETO);
  function validGoal(goal) {
    return (
      !!goal &&
      MACROS.every(
        (key) =>
          Number.isInteger(goal[key]) && goal[key] >= 0 && goal[key] <= 100,
      ) &&
      MACROS.reduce((sum, key) => sum + goal[key], 0) === 100
    );
  }
  // Use the energy from logged macros. Label kcal can differ due to rounding, fibre, etc.
  function macroShares({ fat, protein, carbs }) {
    const energy = { fat: fat * 9, protein: protein * 4, carbs: carbs * 4 };
    const total = energy.fat + energy.protein + energy.carbs;
    if (!Number.isFinite(total) || total <= 0) return null;
    return Object.fromEntries(
      MACROS.map((key) => [key, (energy[key] / total) * 100]),
    );
  }
  function goalOrder(goal) {
    return goal
      ? [...MACROS].sort((a, b) => goal[b] - goal[a])
      : ['protein', 'carbs', 'fat'];
  }
  const api = {
    MEALS,
    KEYS,
    KETO,
    MACROS,
    validGoal,
    macroShares,
    goalOrder,
    dateKey,
    shiftDate,
    baseUnit,
    quantity,
    scaled,
    totals,
    fromProduct,
    isValidEntry,
    validState,
    put,
    validBarcode,
  };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Core = api;
})(globalThis);
