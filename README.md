# Dailyplate

[Open Dailyplate](https://ives.me/dailyplate/)

Dailyplate is an installable food journal. Entries and favourites stay in the browser where you saved them. Barcode lookups send the product code to Open Food Facts.

To move your journal to another browser or site, choose **Settings → Export backup** on the original site. Then choose **Settings → Restore backup** on the new site. Keep the backup file private.

## Local development

The app runs without npm dependencies or a build step. From the project folder, run

    python3 -m http.server 8000 --directory dist

Open http://localhost:8000. Camera access needs localhost or HTTPS. Run the tests with Node.js using

    node test.cjs

## Publishing

GitHub Actions runs the tests on pushes to `main` and publishes `dist/` to GitHub Pages when they pass. When changing cached files, update the cache version in `dist/sw.js` so returning visitors receive the changes.

## Appearance and motion

Dailyplate follows the device's light or dark setting. Open Appearance from the header or Settings to override it or choose Pine, Ocean or Plum. Appearance is saved separately from journal backups.

Tap the breakfast plate to toss the ingredients. The scene uses one Three.js canvas and only requests frames for changes and interactions. A still rendering appears while the graphics load, when reduced motion or data saver is enabled, and when WebGL is unavailable. The journal and its offline cache work independently of the 3D module.

The local copies of Three.js, Geist and Fraunces include their licences in `dist/vendor/`.
