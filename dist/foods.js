(function (root) {
  const GRAMS_PER_OUNCE = 28.349523125;
  // Rank common plain ingredients above prepared dishes for broad searches.
  const staples = new Set([
    2708408,
    2708414, // cooked white and brown rice
    171477,
    2707152, // roasted chicken breast, egg
    175168,
    175167,
    173686, // salmon
    173061,
    168322, // sirloin steak, bacon
    170567,
    170903,
    171304, // almonds, plain Greek yogurt
    2707598,
    2707709,
    173410,
    2710375,
    2708357, // bread, butter, coffee, pasta
  ]);
  function normalize(s) {
    return s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .replace(/berries\b/g, 'berry')
      .replace(/atoes\b/g, 'ato')
      .replace(/([a-z]{3,}[^s])s\b/g, '$1')
      .replace(/\b(egg|nut|pea|fig|oat)s\b/g, '$1');
  }
  function index(rows) {
    return rows.map((row) => ({ text: normalize(row[0]), row }));
  }
  function search(catalogue, personal, query) {
    const q = normalize(query);
    if (q.length < 2) return [];
    const terms = q.split(' ');
    const hits = [];
    function rank(text, id) {
      if (
        !terms.every(
          (term) => text.startsWith(term) || text.includes(' ' + term),
        )
      )
        return 0;
      let score =
        text === q
          ? 220
          : text.startsWith(q + ' ')
            ? 110
            : text.startsWith(q)
              ? 68
              : 45;
      if (text.startsWith(terms[0] + ' ')) score += 12;
      if (terms.every((term) => (' ' + text + ' ').includes(' ' + term + ' ')))
        score += 22;
      if (staples.has(id)) score += 118;
      if (/\braw\b/.test(text) && !text.includes('from raw')) score += 14;
      if (/\b(nfs|unspecified|ns)\b/.test(text)) score -= 12;
      return Math.max(1, score - Math.min(35, text.length / 3));
    }
    for (const food of personal) {
      const score = rank(normalize(food.name));
      if (score) hits.push({ food, score: score + 260 });
    }
    for (const { text, row } of catalogue) {
      const score = rank(text, row[6]);
      if (score) hits.push({ row, score });
    }
    hits.sort((a, b) => b.score - a.score);
    const seen = new Set(),
      results = [];
    for (const hit of hits) {
      let food = hit.food;
      if (hit.row) {
        const [name, kcal, protein, carbs, fat, portions, fdcId] = hit.row;
        food = {
          name,
          kcal,
          protein,
          carbs,
          fat,
          portions,
          fdcId,
          source: 'USDA FoodData Central',
        };
      }
      const key = JSON.stringify([
        food.name,
        food.ml != null,
        food.kcal,
        food.protein,
        food.carbs,
        food.fat,
      ]);
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({ food, personal: !!hit.food });
      if (results.length === 8) break;
    }
    return results;
  }
  function units(food) {
    if (food.ml != null) {
      const volumes = new Map([['mL', 1]]);
      if (Number.isFinite(food.servingMl) && food.servingMl > 0)
        volumes.set('serving', food.servingMl);
      volumes.set('tsp', 5);
      volumes.set('tbsp', 15);
      volumes.set('metric cup', 250);
      return volumes;
    }
    const options = new Map([
      ['g', 1],
      ['oz', GRAMS_PER_OUNCE],
    ]);
    if (Array.isArray(food.portions)) {
      for (const pair of food.portions) {
        if (!Array.isArray(pair)) continue;
        const [label, g] = pair;
        if (
          typeof label === 'string' &&
          label &&
          label.length <= 60 &&
          Number.isFinite(g) &&
          g > 0 &&
          !options.has(label)
        )
          options.set(label, g);
      }
    }
    // US household measures. Keep the preparation (e.g. diced vs puréed)
    // attached to derived measures and prefer explicit USDA spoon weights.
    for (const [label, g] of [...options]) {
      if (!/^cup($|,| )/.test(label) || /\d/.test(label)) continue;
      for (const [spoon, n] of [
        ['tbsp', 16],
        ['tsp', 48],
      ]) {
        const key = label.replace(/^cup/, spoon);
        if (!options.has(key)) options.set(key, g / n);
      }
    }
    if (options.has('tbsp') && !options.has('tsp'))
      options.set('tsp', options.get('tbsp') / 3);
    if (options.has('tsp') && !options.has('tbsp'))
      options.set('tbsp', options.get('tsp') * 3);
    if (
      options.has('tbsp') &&
      ![...options.keys()].some((k) => k.startsWith('cup'))
    )
      options.set('cup', options.get('tbsp') * 16);
    for (const label of ['cup', 'tbsp', 'tsp', 'serving']) {
      if (
        ![...options.keys()].some(
          (k) =>
            k === label ||
            k.startsWith(label + ',') ||
            k.startsWith(label + ' '),
        )
      )
        options.set(label, null);
    }
    return options;
  }
  function defaultUnit(options, preference) {
    if (options.has('mL') && !options.has('g'))
      return preference === 'household' && options.has('serving')
        ? 'serving'
        : 'mL';
    if (preference === 'oz') return 'oz';
    if (preference === 'household') {
      if (options.has('egg')) return 'egg';
      if (options.has('medium') && !options.has('cup')) return 'medium';
      for (const [label, g] of options)
        if (label !== 'g' && label !== 'oz' && g) return label;
    }
    return 'g';
  }
  const api = { index, search, units, defaultUnit };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Foods = api;
})(globalThis);
