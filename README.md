# @buefy/themes

Official themes for [Buefy](https://buefy.org) (Vue 3, built on Bulma v1). Four different looks, each with its own colours, density, shapes, controls and motion, with no changes to your markup and no runtime JavaScript.

> **Status: early (0.x).** Four themes and an entry with all of them. Tokens may change in a minor release; see [CHANGELOG.md](CHANGELOG.md) and the [limitations](#limitations).

## Usage

```sh
npm install @buefy/themes buefy
```

### One theme

Import **one** theme entry; it applies to the whole document immediately. Do not import more than one standalone entry.

```js
import 'buefy/dist/css/buefy.css'
import '@buefy/themes/fluent'   // or /elevated, /glass, /compact
```

**The order matters:** Buefy's CSS first, then the theme, then your own CSS. A theme's selectors weigh no more than Buefy's own, so the last one wins and your CSS needs no tricks.

Watch out for these two. Buefy's CSS then arrives after the theme and takes most of it back, without an error:

- **Buefy's styles come from a component**, for example `@use "buefy/src/scss/buefy"` in the `<style>` of `App.vue`. Import the theme after `App.vue` in your entry file.
- **A page that is loaded later imports Buefy's CSS** (a lazy route). Import it in the entry file instead, before the theme.

To check, run this in the browser's console, or in a test, on a page that has everything loaded:

```js
// true: the theme comes after Buefy
const css = getComputedStyle(document.documentElement)
css.getPropertyValue('--bulma-easing') === css.getPropertyValue('--buefy-motion-ease-standard')
```

With the root entry, set `data-buefy-theme` on `<html>` first. Without it no theme applies, and the check is always `false`.

### Several themes, switched at runtime

The root entry bundles all four themes, but every rule is scoped to `<html data-buefy-theme="NAME">`, so importing it changes nothing until you pick one.

```js
import 'buefy/dist/css/buefy.css'
import '@buefy/themes'
```

```html
<html data-buefy-theme="fluent">
```

```js
document.documentElement.dataset.buefyTheme = 'glass'   // switch
delete document.documentElement.dataset.buefyTheme      // back to plain Buefy
```

The attribute must be on `<html>` (themes are page-wide, not per subtree). It is independent of Bulma's light/dark switch and composes with it:

```html
<html data-buefy-theme="fluent" data-theme="dark">
```

Tests verify that the root entry renders **exactly** like the matching standalone entry, on every computed property of every element, in light and dark.

### Sass

Needs Sass 1.72 or newer.

```scss
@use "pkg:@buefy/themes/fluent";
```

#### Configuring the accent

In CSS, set the accent as three numbers. They drive `primary` and `link`, also while the app runs, and the browser works out readable text colours from them:

```css
:root {
  --buefy-accent-h: 256;   /* hue, 0 to 360 */
  --buefy-accent-s: 60;    /* saturation, 0 to 100 */
  --buefy-accent-l: 59;    /* lightness, 0 to 100 */
}
[data-theme="dark"] {
  --buefy-accent-l: 78;    /* usually lighter in dark mode; repeat it in @media (prefers-color-scheme: dark) */
}
```

The numbers have **no unit**: with `60%` or `256deg`, browsers drop the colour, and buttons become transparent.

Tests set 672 accents this way: text on a filled button and links on the page have at least 4.5:1 with all of them. Browsers without the CSS function `pow()` (for example Chrome before 125 and Firefox before 118) use the accent, with readable text on buttons, but links keep the lightness of the theme's own accent.

In Sass, set it as a colour:

```scss
// your own brand colour; the dark-mode accent is derived automatically
@use "pkg:@buefy/themes/fluent" with ($accent: #7957d5);

// ...or choose the dark-mode accent yourself
@use "pkg:@buefy/themes/fluent" with ($accent: #7957d5, $accent-dark: #b39cf0);

// ...or keep your own Bulma palette and take only the rest of the theme
@use "pkg:@buefy/themes/fluent" with ($accent: none);

// the root entry configures only its fluent scope
@use "pkg:@buefy/themes" with ($fluent-accent: #7957d5, $fluent-accent-dark: #b39cf0);
```

| Variable | Meaning |
|---|---|
| `$accent` | A colour, or `none` to keep your own `primary` and `link`. Default: Fluent blue (`#0f6cbd`). It drives `primary` and `link`. |
| `$accent-dark` | A colour for dark mode. Default: Fluent's dark blue (`#479ef5`), or, when only `$accent` is set, `$accent` lightened until it reaches 4.5:1 against the dark page. |

Links use a shade of the accent that has 4.5:1 on the page. One thing is **not** checked for you: in light mode, outlined buttons draw with the accent itself on a white page, so a very light accent (a yellow, say) can fall below 4.5:1 there. Pick a darker `$accent` in that case. Passing something that is not a colour fails the build with a message saying so.

The lighter and darker shades of the palette (`has-text-primary-30`, `is-primary is-light`) take their lightness from the Sass accent and their hue from the tokens.

The other themes have no Sass setting for the accent. Change it with the CSS tokens above: `elevated` is pine green, `glass` is indigo, and `compact` has ink instead of a colour.

### For tools and AI agents

`@buefy/themes/manifest` is a JSON description generated at build time: theme names and one-line summaries, exact import statements, the activation attribute, every public `--buefy-*` token with its description (read from the Sass source), opt-in classes, accessibility guarantees and file sizes.

```js
import manifest from '@buefy/themes/manifest' with { type: 'json' }
```

| Subpath | Look |
|---|---|
| `@buefy/themes/elevated` | Soft, warm and roomy, for apps that customers use: white cards with warm shadows on a cream page, no lines, a pine green accent, 44px controls with soft corners, tonal buttons and chips for tabs. Nothing is translucent. **Available now.** |
| `@buefy/themes/fluent` | Calm and precise, for productivity apps: white cards with a hairline on a pure grey page, a blue accent, 14px text and 32px controls. Fields have a strong bottom edge, active items and tabs a short accent bar. Dropdowns are frosted (solid fallback for reduced transparency, forced colours and older browsers). **Available now.** |
| `@buefy/themes/glass` | Luminous and airy, for expressive apps: the page has a soft colour wash, cards are translucent panels on it, and the navbar and the sidebar float. Controls are capsules, the accent is indigo. Bars, dropdowns, dialogs, snackbars and plain toasts blur what is behind them; coloured toasts (`is-success`, `is-link`, …) stay solid, because translucency would shift their meaning and break contrast. Everything has a solid fallback. **Available now.** |
| `@buefy/themes/compact` | Dense and exact, for data that people work with all day: 13px text, 28px controls, 29px rows, grid lines instead of shadows, ink instead of an accent colour, a dark navbar in both modes and nearly square corners. On touch screens controls are 36px. **Available now.** |
| `@buefy/themes` | All four themes, inactive until `<html data-buefy-theme="…">` is set. |

CSS sizes (unminified / gzipped): `elevated` 82.2 KB / 10.9 KB, `fluent` 85.9 KB / 11.2 KB, `glass` 97.1 KB / 12.8 KB, `compact` 91.0 KB / 11.8 KB, all four 283.5 KB / 27.4 KB. Exact figures for each build are in the manifest, and CI enforces a budget (`size-budget.json`) so growth has to be deliberate.

## Screenshots

An app screen with an open dropdown, a table and toasts, rendered by Buefy itself, in light and dark. Regenerate them with `npm run docs:screenshots`. [All themes and plain Buefy side by side](https://raw.githubusercontent.com/buefy/themes/main/docs/images/side-by-side.png) also shows the form and the dialog.

| | Light | Dark |
|---|---|---|
| `elevated` | ![elevated, light](https://raw.githubusercontent.com/buefy/themes/main/docs/images/elevated-light.png) | ![elevated, dark](https://raw.githubusercontent.com/buefy/themes/main/docs/images/elevated-dark.png) |
| `fluent` | ![fluent, light](https://raw.githubusercontent.com/buefy/themes/main/docs/images/fluent-light.png) | ![fluent, dark](https://raw.githubusercontent.com/buefy/themes/main/docs/images/fluent-dark.png) |
| `glass` | ![glass, light](https://raw.githubusercontent.com/buefy/themes/main/docs/images/glass-light.png) | ![glass, dark](https://raw.githubusercontent.com/buefy/themes/main/docs/images/glass-dark.png) |
| `compact` | ![compact, light](https://raw.githubusercontent.com/buefy/themes/main/docs/images/compact-light.png) | ![compact, dark](https://raw.githubusercontent.com/buefy/themes/main/docs/images/compact-dark.png) |

## Customising

### Tokens

Every theme is a set of values for these public custom properties, and they are the supported way to customise a theme. Components read them (through Bulma's own `--bulma-*` variables), so changing one changes every component that uses it. `dist/manifest.json` lists the same tokens.

| Token | Controls |
|---|---|
| `--buefy-elevation-1` | Resting surfaces: box, card |
| `--buefy-elevation-2` | Raised surfaces: navbar dropdown, dropdown, datepicker, tooltip |
| `--buefy-elevation-3` | Transient notices: toast, snackbar, notification |
| `--buefy-elevation-4` | Overlays: modal, sidebar |
| `--buefy-motion-duration-fast` | Hover and press feedback |
| `--buefy-motion-duration-normal` | Most state changes |
| `--buefy-motion-duration-slow` | Entrances of large surfaces |
| `--buefy-motion-ease-standard` | Default curve |
| `--buefy-motion-ease-decelerate` | Elements entering |
| `--buefy-motion-ease-accelerate` | Elements leaving |
| `--buefy-focus-ring-width` | Focus ring thickness |
| `--buefy-focus-ring-offset` | Gap between element and focus ring |
| `--buefy-focus-ring-color` | Focus ring colour |
| `--buefy-material-blur` | Backdrop blur radius for frosted surfaces |
| `--buefy-material-saturate` | Backdrop saturation multiplier |
| `--buefy-material-tint` | Surface tint laid over the blurred backdrop |
| `--buefy-material-border` | Hairline edge colour for material surfaces |
| `--buefy-surface-page` | Page background (the layer everything sits on) |
| `--buefy-page-image` | Image over the page color; none switches it off |
| `--buefy-surface-raised` | Cards and boxes: the layer above the page |
| `--buefy-surface-overlay` | Dropdowns and dialogs. Follows `surface-raised` unless it is set |
| `--buefy-surface-sunken` | Tracks and strips: the layer below a card |
| `--buefy-divider` | Line between rows |
| `--buefy-scrim` | Color behind a dialog |
| `--buefy-scrim-blur` | Blur behind a dialog |
| `--buefy-accent-h` | Accent hue, 0 to 360, without a unit |
| `--buefy-accent-s` | Accent saturation, 0 to 100, without a unit |
| `--buefy-accent-l` | Accent lightness, 0 to 100, without a unit |
| `--buefy-accent-on-l` | Lightness of text on an accent fill, worked out from the accent |
| `--buefy-accent-text-l` | Lightness of the accent as text, worked out from the accent |
| `--buefy-radius-item` | Corners of dropdown and menu items |
| `--buefy-radius-tag` | Corners of tags |
| `--buefy-radius-dropdown` | Corners of dropdowns |
| `--buefy-radius-dialog` | Corners of dialogs |
| `--buefy-radius-textarea` | Corners of fields of several lines |
| `--buefy-radius-row` | Corners of a selected table row |
| `--buefy-radius-bar` | Corners of a floating navbar |
| `--buefy-heading-weight` | Font weight of titles |
| `--buefy-heading-tracking` | Letter spacing of titles |
| `--buefy-label-weight` | Font weight of field labels |
| `--buefy-label-size` | Font size of field labels |
| `--buefy-caps-transform` | Small caps style: text-transform |
| `--buefy-caps-size` | Small caps style: font size |
| `--buefy-caps-weight` | Small caps style: font weight |
| `--buefy-caps-tracking` | Small caps style: letter spacing |
| `--buefy-numeric` | font-variant-numeric of the page |
| `--buefy-item-padding` | Padding of dropdown items |
| `--buefy-border-strong-l` | Lightness of the edge of fields, checkboxes and switches |
| `--buefy-field` | Fill of fields |
| `--buefy-control-opacity` | Opacity of a tonal or glass button |
| `--buefy-control-opacity-hover` | The same under the pointer |
| `--buefy-pressed-scale` | Scale of a pressed button |
| `--buefy-hover-shift` | How far a button moves under the pointer |
| `--buefy-disabled-opacity` | Opacity of disabled buttons |
| `--buefy-outline-width` | Border of outlined buttons |
| `--buefy-edge` | Light inner edge of translucent things |
| `--buefy-hover` | Laid over an item under the pointer |
| `--buefy-tonal` | The accent at low strength |
| `--buefy-tonal-l` | The same: lightness, before it is made translucent |
| `--buefy-tonal-text-l` | Lightness of text on a tonal fill |
| `--buefy-tonal-text` | Text on a tonal fill |
| `--buefy-chosen` | Fill of the active item |
| `--buefy-chosen-text` | Text of the active item |
| `--buefy-chosen-shadow` | Shadow of the active item |
| `--buefy-chosen-weight` | Font weight of the active item |
| `--buefy-soft-fill-l` | Status colors at low strength: lightness of the fill |
| `--buefy-soft-opacity` | Status colors at low strength: opacity of the fill |
| `--buefy-soft-text-l` | Status colors at low strength: lightness of the text |
| `--buefy-soft-line-l` | Status colors at low strength: lightness of the line |
| `--buefy-soft-line-opacity` | Status colors at low strength: 0% without a line |
| `--buefy-bar` | Fill of an inverse navbar |
| `--buefy-bar-field` | Fill of a field in an inverse navbar |
| `--buefy-bar-field-text-l` | The same: lightness of the text |
| `--buefy-bar-field-weak-l` | The same: lightness of placeholder and icon |
| `--buefy-bar-field-line` | The same: its edge |
| `--buefy-inverse` | Fill of snackbars and plain toasts |
| `--buefy-inverse-text` | Text of snackbars and plain toasts |
| `--buefy-inverse-accent` | Action of a snackbar |
| `--buefy-focus-inner` | Color of the second focus ring |
| `--buefy-link-decoration` | Decoration of links in text and tables |
| `--buefy-item-size` | Font size of dropdown items |
| `--buefy-item-weight` | Font weight of tabs, links in tables and table heads |
| `--buefy-item-height` | Height of side menu items |
| `--buefy-menu-padding` | Padding around the items of a dropdown |
| `--buefy-tag-height` | Height of tags |
| `--buefy-progress-small` | Height of small progress bars |
| `--buefy-tag-padding` | Padding of tags |
| `--buefy-card-title-size` | Font size of card titles |
| `--buefy-dialog-head-padding` | Padding of the head of a dialog |
| `--buefy-dialog-foot-padding` | Padding of the foot of a dialog |
| `--buefy-toast-padding` | Padding of toasts |
| `--buefy-toast-size` | Font size of toasts |
| `--buefy-toast-weight` | Font weight of toasts |
| `--buefy-tag-size` | Font size of tags |
| `--buefy-tag-weight` | Font weight of tags |
| `--buefy-navbar-padding` | Padding of the navbar |
| `--buefy-bar-gap` | Space around a floating navbar or sidebar |
| `--buefy-switch-width` | Width of a switch |
| `--buefy-switch-height` | Height of a switch |
| `--buefy-switch-thumb` | Size of the thumb of a switch |
| `--buefy-radius-switch` | Corners of a switch |
| `--buefy-radius-switch-thumb` | Corners of the thumb of a switch |
| `--buefy-radius-progress` | Corners of progress bars |
| `--buefy-marker-width` | Thickness of the bar next to an active item |
| `--buefy-marker-inset` | Distance of that bar from the ends of the item |

Not every theme uses every token (only `fluent` and `glass` set the `material-*` tokens, for example), and not every component reads every token.

### Overriding a token

Set it on `:root`, in any stylesheet:

```css
:root {
  --buefy-elevation-2: 0 6px 20px rgb(0 0 0 / 0.18);
  --buefy-motion-duration-normal: 120ms;
}
```

This is tested for all four themes and the root entry, in light, dark and forced light/dark. An override applies to both colour schemes, so set the dark value yourself under `[data-theme="dark"]` (and an `@media (prefers-color-scheme: dark)` block) if the two should differ. A forced-dark or forced-light subtree (`data-theme` on an inner element) sets its own tokens and is not reached by a root override.

The navbar of `compact` is such a part: it is dark on a light page. To change it along with the page, name it too:

```css
:root,
.navbar {
  --buefy-accent-h: 256;
  --buefy-accent-s: 60;
  --buefy-accent-l: 59;
}
```

Bulma's variables (`--bulma-radius`, `--bulma-box-shadow`, …) and ordinary rules for Buefy's classes win over the theme too, with the selectors Buefy uses, when they come after the theme. The selector that 0.1.0 needed (`html:root:root:root:root:root`) still works.

### Light and dark

Themes follow Bulma's switch: the system setting, `data-theme="light"` or `"dark"`, and `.theme-light` or `.theme-dark`, on `<html>` or on a part of the page. On `<html>`, `data-theme="auto"` and `"system"` follow the system. Any other name of your own counts as light, also in a dark system.

## Frosted material and accessibility

Frosted surfaces (the dropdowns of `fluent`; the bars, dropdowns, dialogs and plain notices of `glass`) are translucent over a blurred backdrop. The cards, boxes and messages of `glass` are translucent without blur, on the colour wash of the page. If you set your own page background in `glass`, check the text on them. The wash is a fixed layer, `html::before`; `--buefy-page-image: none` removes it. To give a floating navbar a colour of your own, set `--bulma-navbar-background-color` or use a class like `has-background-info`: the layer of the bar covers an ordinary `background-color`. Frosted surfaces fall back to a solid surface when `backdrop-filter` is unsupported, under `prefers-reduced-transparency`, and in forced-colors mode. Under `prefers-reduced-transparency`, the cards, boxes, messages, light notifications, soft tags and fields of `glass` are solid as well; its default buttons keep a translucent fill on that solid surface. Each fallback is exercised in a real browser.

What the test suite checks, in light and dark:

- **Contrast:** WCAG AA (4.5:1) for text on frosted surfaces over worst-case pure black and pure white backdrops, and for button text, body text and the focus ring (3:1).
- **axe-core audit** of a component gallery (WCAG 2.0, 2.1 and 2.2, levels A and AA). A theme must add no violation that plain Buefy does not already have. Plain Buefy itself has two contrast issues in the gallery (the default turquoise outlined button on white, and the `is-light` tag in dark mode); the themes replace the turquoise with their own accent.
- **App screens:** the same contrast check, plus target size, on three whole screens rendered by Buefy.
- **Visual regression:** screenshots of the gallery for every theme in light and dark, at desktop and mobile width, and right-to-left. Text is rendered transparent so results do not depend on installed fonts.
- **Reduced motion, reduced transparency and forced colors** are emulated and verified. In forced-colors mode, surfaces keep an edge, and checked boxes, switches, active items and selected rows stay visible, also with versions of Buefy that do not do this themselves. Buefy before 3.6 leaves some parts invisible there, and the themes do not add them: progress bars, the track of a slider, the dots of a carousel, the active step, the selected day of a calendar and the selected hour of the clock.

Custom colours added through Bulma's `$custom-colors` are not part of the standard-colour exclusion list, so verify the contrast of any custom-coloured toast under `glass`.

## Browser support

The build targets Chrome and Edge 100, Firefox 100 and Safari 15.4 or newer, and keeps the `-webkit-backdrop-filter` prefix older Safari needs. Frosted surfaces need `backdrop-filter` (and `color-mix()` for notices) and fall back to solid surfaces where those are missing, so older browsers still get a fully working, just not frosted, interface.

**Tested in Chromium and Firefox, not in Safari.** The real-browser tests (theme behaviour, the axe audit, the playground) run in headless Chromium and in Firefox on every push. The screenshots (visual regression) and the `prefers-reduced-transparency` tests are Chromium-only: Firefox cannot emulate that preference, and visual baselines are per browser. WebKit/Safari is **not** tested, so the `-webkit-backdrop-filter` path and Safari's rendering are unverified.

Run the browser tests in Firefox yourself with `BROWSER=firefox npm run test:cascade` (after `npx playwright-core install firefox`).

## Limitations

These are known and intentional:

- **`fluent`, `glass` and `compact` change what `1rem` is**, in the whole app. Their text is 14px, 15px and 13px, and Bulma sets the text size on `<html>`. So a width of `10rem` in your own CSS becomes 140px, 150px or 130px, and so do other libraries that use `rem`. To keep 16px, set `:root { --bulma-body-size: 1em }`. Text and controls of the theme are then larger as well.
- **Coloured navbars** (`<nav class="navbar is-primary">` and the other colours, also those of `$custom-colors`) have the theme's colour and sizes, and in `glass` they float. Their items are marked as in Bulma, not in the way of the theme. The same goes for a navbar with one of Bulma's helpers, such as `has-background-info`.
- **On a colour**, that is in a hero or notification with a colour or in an element with a `has-background-*` class, translucent parts of `glass` and `elevated` are solid, and tables, side menus and pages of a pagination have a fill. The themes know Bulma's own colours there, not those of `$custom-colors` or a background from your own CSS. Use `is-light` or a box of your own there, and check the contrast.
- **Buefy's text colour helpers** keep Bulma's fixed colours, which can be hard to read in dark mode. The exceptions are `has-text-grey`, which is the theme's muted text colour, and `has-text-danger` in glass, which is as light or dark as an error message.
- **From Sass, only the accent of `fluent` is configurable.** Everything else is customised through the CSS tokens above and Bulma's variables.
- **Load the theme after Buefy.** Before it, only the tokens apply, and Buefy's own values win over the rest.
- **One standalone theme per page.** Do not import two standalone entries. Use the root entry to switch.
- **The theme attribute belongs on `<html>`.** Themes are page-wide, not per subtree. Light/dark does work per subtree.
- **Custom colours** (Bulma's `$custom-colors`) are not themed, and `glass` may frost a custom-coloured toast that has not been checked for contrast.
- **Not themed:** the shadow on Buefy's mobile table cards (it is set inside a media query) and the carousel's slide easing.
- **Plain Buefy's own contrast issues remain.** The audit only fails on issues a theme adds; see the accessibility section.
- **Not tested:** Safari/WebKit, Nuxt itself (the SSR build is tested with Vite), and any bundler other than Vite.
- **Visual baselines were generated on Linux.** If CI renders slightly differently, regenerate them there.

## Disclaimer

The `fluent` theme is inspired by Microsoft's Fluent Design System. This project is not affiliated with or endorsed by Microsoft, and ships no Microsoft fonts, icons or assets.

## Development

Requires Node 20 or newer (`.nvmrc` pins 22).

```sh
npm install
npm run build    # compile src/entries/* to dist/
npm test         # build, exports check, size budget, publint, unit + contract + real-browser + visual tests
npm run test:consumers  # pack the tarball, install it into a fresh project, use it from Vite/Sass/TS/Node (needs network)
npm run playground  # after a build: open playground/dist/index.html (THEME=elevated|fluent|glass|compact|all)
npm run screens  # after a build: every theme and plain Buefy, every screen, as PNG files in playground/dist/screens
npm run test:contract  # after a build: do the variables and selectors the themes use exist in the installed Buefy (or in BUEFY_DIR)
npm run test:difference  # after a build: how much the themes differ from each other, in numbers
```

The playground has three app screens (`index.html`), one page with every component (`components.html`) and, with `THEME=all`, all themes side by side (`sheet.html`).

The themes must be easy to tell apart. `tests/difference.test.mjs` compares the computed styles of the main components between every pair of themes, and between each theme and plain Buefy. What it compares, the limits and the pairs that are still too alike are in `tests/difference.config.mjs`.

Browser tests use Playwright; install the browser once with `npx playwright-core install chromium-headless-shell`, or use one you already have with `BROWSER_PATH=/usr/bin/chromium`.

Visual baselines live in `tests/visual/baseline/`. After an intentional visual change, review the result with `npm run playground` and regenerate them with `UPDATE_VISUAL=1 npm run test:visual`. A failed comparison writes the actual image and a diff to `tests/visual/__diff__/` (git-ignored).

### How a theme is built

A theme is a look: one Sass map with values (`src/looks/_<name>.scss`). The kit (`src/kit/`) turns it into CSS:

- `_schema.scss`: the keys a look can have, and the public tokens. A key that is not set leaves Buefy as it is; an unknown key stops the build.
- `_theme.scss`: `kit.theme($look)` sets the tokens per mode, binds them to the `--bulma-*` variables that components read, and adds rules only where Buefy has no variable. `kit.themes()` does it for several looks under `<html data-buefy-theme="NAME">` and shares the rules they have in common.
- `_scope.scss`: the selectors. Conditions are in `:where()`, so no selector is heavier than Buefy's own, and tokens have no weight at all.
- `recipes/`: the kinds of controls, one file per group. A look picks a kind by name (`controls`), and its rules are written once, however many looks use it. `_select.scss` finds the looks that picked it.
- `_accent.scss`, `_color.scss`: readable text colours, in CSS and in Sass.
- `_material.scss`, `_forced.scss`: frosted surfaces and forced colors.

Both entries use the same mixins, so they cannot drift apart. `tests/contract.test.mjs` fails if a selector or variable the kit uses disappears from the installed Buefy, and `tests/kit-keys.test.mjs` if a key of a look has no visible effect. `tests/fixtures/_columns.scss` has a test look per design, so each `tests/recipe-*.test.mjs` checks its group on all of them. The kit is not exported yet.

### Releasing

1. Bump `version` in `package.json` (and move the `CHANGELOG.md` entry out of "Unreleased"), and merge to `main`.
2. Publish a GitHub release from `main` whose tag matches the version (`v0.1.0` for `0.1.0`).
3. The `Publish @buefy/themes to NPM` workflow runs the full test suite and the consumer install tests, then publishes with `npm publish`. A manual run (workflow dispatch) is also available.

Publishing uses npm [Trusted Publishing](https://docs.npmjs.com/trusted-publishers) over OIDC, so there is no token to store, and provenance is attached automatically. It needs a GitHub environment named `npm-publish` (restrict it to `main` and add required reviewers if you want an approval step), the `@buefy` npm org, and a trusted publisher configured for this repository and workflow on the package's npm settings page.

## License

[MIT](LICENSE)
