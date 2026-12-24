# ayodejiodetola.com

My portfolio: <https://ayodejiodetola.com/>

The site is plain HTML, CSS, and JavaScript. It has no build step and no framework.

| File | Contents |
|---|---|
| `index.html` | All text and page structure |
| `style.css` | Colors, type, and layout. The colors are at the top. |
| `main.js` | The planet, the full-size screenshots, the theme button, and the animations |
| `images/` | Screenshots and diagrams |
| `diagrams/` | TikZ sources for three of the diagrams. To rebuild them, run `build.sh`. |
| `animations/` | Manim sources for the three research animations. To rebuild them, run `build.sh`. |
| `social/card.html` | The picture in link previews. To change it, save a 1200 by 630 screenshot of this page as `images/share.png`. |

## Edit the site

1. Change the text in `index.html`.
2. To preview, run `python -m http.server` in this folder, and then open <http://localhost:8000>.
3. If you changed `style.css` or `main.js`, increase the `?v=` number on both links at the top of `index.html`. Otherwise, browsers can use the old file for 10 minutes.
4. Commit and push to `main`. GitHub Pages publishes the change in about a minute.

Formulas use MathML, which browsers display without a library.

The text follows the [Google developer documentation style guide](https://developers.google.com/style): short sentences, active voice, and present tense.
