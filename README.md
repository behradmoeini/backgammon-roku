# Backgammon - Takhte Nard (تخته‌نرد)

Classic backgammon for Roku, dressed as a Persian khatam board: walnut and inlay,
bone and ebony checkers, a santur soundtrack in dastgah Shur. Play against the
computer at three levels, in English or Persian.

- `tools/roku.sh build | install | package | test`
- `tools/make-art.js` draws all the art as SVG; `tools/svg2png.js` renders it to `images/`.
- `tools/make-sounds.py` synthesizes the sounds and music.
- Rules and the computer player: `source/Engine.brs` (tests in `tests/EngineTest.brs`).

[Privacy Policy](PRIVACY.md) · [Terms of Use](TERMS.md)

Fonts: Vazirmatn (SIL Open Font License, `fonts/OFL.txt`).
