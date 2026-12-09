# Backgammon - Takhte Nard (تخته‌نرد)

Classic backgammon for Roku, dressed as a Persian khatam board: walnut and inlay,
bone and ebony checkers, a santur soundtrack in dastgah Shur. Play against the
computer at three levels, in English or Persian.

- `tools/roku.sh build | install | package | test`
- `tools/make-art.js` draws all the art as SVG; `tools/svg2png.js` renders it to `images/`.
- `tools/make-sounds.py` synthesizes the sounds and music.
- Rules and the computer player: `source/Engine.brs` (tests in `tests/EngineTest.brs`).

## Android TV

The same game as an HTML5 page (`web/`, a port of the Roku scene and `source/Engine.brs`) inside a
full-screen WebView (`android/`, package `app.takhtenard`, TV only, no permissions, no network).

- `tools/android.sh` → `dist/TakhteNard-<version>.aab` (Google Play) and `.apk`; needs JDK 17 and the Android SDK.
  It runs `tools/build-web.sh`, which copies `web/` and the images, sounds and fonts it uses into `android/app/src/main/assets/www/`.
- `node tools/test-web.js` tests the engine and plays the web game in headless Chrome.
- The remote's Back button calls `window.tvBack()` (true = handled, false = close the app).
- Signed with the Play upload key `~/.play-upload-keys/takhte-nard-upload.jks` (not in the repository).
- Store texts and pictures: `store/play/` (`tools/make-play-art.js` renders the icon, banner and feature graphic).
- Raise `versionCode` in `android/app/build.gradle` for every Play upload.

[Privacy Policy](PRIVACY.md) · [Terms of Use](TERMS.md)

Fonts: Vazirmatn (SIL Open Font License, `fonts/OFL.txt`).
