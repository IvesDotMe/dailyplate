"""Build Dailyplate's offline catalogue from the two USDA FoodData Central ZIPs."""
import csv
import io
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from zipfile import ZipFile

# FoodData Central IDs in kcal, protein, carbohydrate, total fat order per 100 g.
nutrients = (1008, 1003, 1005, 1004)
catalogue = {}


def portion(units, label, weight, count=1):
    label = ' '.join(label.lower().split())
    if count <= 0 or weight <= 0 or not label:
        return
    # A fixed weight is handled by the unit picker. Skip ambiguous yields.
    if re.match(r'^(oz|lb|ounces?|g|gram|pound|ml|unit|nlea|fl oz|guideline|surface inch|quantity|\d)\b', label):
        return
    if 'yield' in label or 'from 19' in label:
        return
    if count != 1 and not re.fullmatch(r'(cups?|tbsp|tsp|tablespoons?|teaspoons?|pieces?|slices?)',label):
        return
    label = re.sub(r'\s*\((?:1 nlea serving|[248] fl oz)\)$', '', label)
    label = re.sub(r', nfs$', '', label)
    label = re.sub(r'^tablespoons?\b', 'tbsp', label)
    label = re.sub(r'^teaspoons?\b', 'tsp', label)
    label = re.sub(r'^(cup|piece|slice)s\b', r'\1', label)
    label = label.replace('avocado, ns as to florida or california', 'avocado')
    if len(label) <= 52:
        units.setdefault(label, round(weight / count, 5))


def add(food_id, name, values, units):
    if not all(key in values and values[key] >= 0 for key in nutrients):
        return
    name = ' '.join(name.split()).replace(', NS as to', ', unspecified')
    if len(name) > 180:
        return
    if food_id == 171705:
        name = 'Avocado, raw'
    elif food_id in (171706, 171707):
        name = name.replace('Avocados', 'Avocado')
    # Prefer the general cup, then cups by preparation, then individual servings.
    def rank(pair):
        label = pair[0]
        if label == 'cup':
            return 0
        if label.startswith('cup'):
            return 1
        return 2 if label in ('tbsp', 'medium', 'slice', 'piece', 'egg') else 3
    measures = sorted(units.items(), key=rank)
    catalogue.setdefault(name.casefold(), [name, *(values[k] for k in nutrients), measures, food_id])


def rows(archive, filename):
    path = next(name for name in archive.namelist() if name.endswith('/'+filename+'.csv'))
    return csv.DictReader(io.TextIOWrapper(archive.open(path), encoding='utf-8-sig'))


def legacy(archive):
    values = defaultdict(dict)
    measures = defaultdict(dict)
    for row in rows(archive, 'food_nutrient'):
        key = int(row['nutrient_id'])
        if key in nutrients and row['amount']:
            values[row['fdc_id']][key] = float(row['amount'])
    for row in rows(archive, 'food_portion'):
        portion(measures[row['fdc_id']], row['modifier'], float(row['gram_weight']), float(row['amount'] or 0))
    for row in rows(archive, 'food'):
        key = row['fdc_id']
        add(int(key), row['description'], values[key], measures[key])


def survey(archive):
    for food in json.loads(archive.read('surveyDownload.json'))['SurveyFoods']:
        values = {v['nutrient']['id']: v['amount'] for v in food['foodNutrients'] if 'amount' in v}
        measures = {}
        for item in food['foodPortions']:
            desc = item['portionDescription']
            if desc.startswith('1 '):
                portion(measures, desc[2:], item['gramWeight'])
        add(food['fdcId'], food['description'], values, measures)


if __name__ == '__main__':
    with ZipFile(sys.argv[1]) as archive:
        legacy(archive)
    with ZipFile(sys.argv[2]) as archive:
        survey(archive)
    output = Path(__file__).resolve().parents[1] / 'dist/foods.json'
    with output.open('w', encoding='utf-8') as f:
        f.write('[\n')
        f.write(',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':'))
                            for _, row in sorted(catalogue.items())))
        f.write('\n]\n')
    print(len(catalogue), 'foods')
