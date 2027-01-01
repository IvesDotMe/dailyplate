# Dailyplate

[Open Dailyplate](https://ives.me/dailyplate/)

Dailyplate is an installable food journal. Entries and favourites stay in the browser where you saved them. Barcode lookups send the product code to Open Food Facts.

To move your journal to another browser or site, choose **Settings → Export backup** on the original site. Then choose **Settings → Restore backup** on the new site. Keep the backup file private.

## Search and portion units

In **Add food**, type at least two characters and select a result to fill in the nutrition fields. Search runs in your browser and includes favourites, previously logged foods and the offline USDA catalogue. You can still enter your own food or scan a barcode.

**Settings → Portion units** saves the default for this browser. Grams are the starting default. Household measures use the selected food's serving weights and fall back to grams. The picker also supports ounces. Choose the preparation that matches your food, such as cubed or puréed avocado. When no weight is known, enter the grams for one measure from a label or scale. The journal stores the portion and uses grams for calculations.

The catalogue uses [USDA FoodData Central](https://fdc.nal.usda.gov/download-datasets/), SR Legacy (April 2018) and FNDDS 2021–2023 (October 2024). Values are per 100 g. Household measures are estimates. Spoon conversions use 16 tablespoons or 48 teaspoons per US cup where a more specific weight is unavailable.

To regenerate `dist/foods.json`, download the [SR Legacy CSV archive](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip) and [FNDDS JSON archive](https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_survey_food_json_2024-10-31.zip), then pass both ZIP paths to the generator.

    python3 tools/foods.py /path/to/sr.zip /path/to/survey.zip

## Barcode scanning

Open **Scan barcode** and hold the phone far enough back for the bars to look sharp. Keep both ends of the barcode inside the frame. Pinch the preview or use the zoom slider to adjust between 1× and 3×. Phones start at 2×, and the scanner remembers the last zoom while the app is open. If the phone lists several cameras, try the main rear camera.

The scanner requests continuous focus and camera zoom where available. It applies any remaining zoom to both the preview and the area it reads. Camera frames stay in the browser. Manual barcode entry still works without camera permission.

After scanning or typing a barcode, Dailyplate checks saved foods first. During an online lookup, the scanner shows the code and a spinner. If Open Food Facts has no matching product, the connection fails or the lookup takes longer than 12 seconds, you can retry, scan again or enter the food manually.

For products marked per 100 mL by Open Food Facts, Dailyplate stores volume and uses the listed serving size when available. You can switch between mL, metric teaspoons (5 mL), tablespoons (15 mL) and cups (250 mL). Renaming a scanned food keeps its barcode and nutrition values. Once logged, you can find it by that name in Add food.

## Macro goals

Open **Settings → Macro goals → Set goal** to choose Keto (75% fat, 20% protein, 5% carbs) or enter a custom split that totals 100%. Goals start off. Tap the active goal in the journal to change it or turn it off.

The journal compares the selected day's estimated calorie shares with your current targets, highest target first. The coloured bars show the logged shares and the white marks show the targets. The food form previews how a portion changes that day's split. The calculation uses 9 kcal per gram of fat and 4 per gram of protein or carbs, with carbs as logged. The calorie total still uses the values entered for each food.

Backups include the current goal. Restoring an older backup without a goal turns goals off.

## Local development

The app runs without npm dependencies or a build step. From the project folder, run

    python3 -m http.server 8000 --directory dist

Open http://localhost:8000. Camera access needs localhost or HTTPS. Run the tests with Node.js using

    node test.cjs

## Publishing

GitHub Actions runs the tests on pushes to `main` and publishes `dist/` to GitHub Pages when they pass. When changing cached files, update the cache version in `dist/sw.js` so returning visitors receive the changes.

## Appearance and motion

Dailyplate follows the device's light or dark setting. Open Appearance from the header or Settings to override it or choose Pine, Ocean or Plum. Appearance is saved separately from journal backups.

The meal icons use a sunrise, sun, moon and stars. Selecting Keto also removes toast from the animated and offline plates. Tap the breakfast plate to toss the ingredients. The scene uses one Three.js canvas and only requests frames for changes and interactions. A still rendering appears while the graphics load, when reduced motion or data saver is enabled, and when WebGL is unavailable. The journal and its offline cache work independently of the 3D module.

The local copies of Three.js, Geist and Fraunces include their licences in `dist/vendor/`.
