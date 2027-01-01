# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project aims to
follow [Semantic Versioning](https://semver.org/). Until 1.0, a change to the
public token schema (`--buefy-*`) may happen in a minor release; it will be listed
here.

## [Unreleased]

### Added

- **A fourth theme, `@buefy/themes/compact`:** small text, low rows, grid lines and ink, for apps with much data.
- Public tokens for the parts that the new looks style: corners, small caps, items, tags, switches, notices and dialogs. The README lists them.
- **Sass configuration of the `fluent` accent:** `@use "pkg:@buefy/themes/fluent" with ($accent: …, $accent-dark: …)`, `$accent: none` to keep your own Bulma palette, and `$fluent-accent` / `$fluent-accent-dark` on the root entry. A single `$accent` derives a dark-mode accent that is readable on the dark page, and filled-button text is chosen for contrast.
- **The `fluent` accent as CSS tokens:** `--buefy-accent-h`, `-s` and `-l` change `primary` and `link` while the app runs. The browser works out readable text colours (`--buefy-accent-on-l`, `--buefy-accent-text-l`).
- `--buefy-surface-overlay`: the surface of dropdowns and dialogs.
- Forced-colors mode: checked boxes, switches, active items and selected rows stay visible.
- README: token reference, how to override a token, screenshots.
- Playground: three whole app screens rendered by Buefy, and all themes side by side. `npm run screens` writes them as images.
- A test that measures how much the themes differ from each other and from plain Buefy (`npm run test:difference`).
- Repository files: `.editorconfig`, issue and pull request templates, `CONTRIBUTING.md`, funding, CodeQL.

### Fixed

- The heading of a panel without a colour is readable in dark mode, and a panel has the surface of a card.
- Text stays readable where a control lies on a colour (a hero, a notification, a `has-background-*` class) or in a light or dark part of the page: default buttons, tags, fields, boxes, messages, tables, side menus and pagination get a solid ground there.
- A navbar with a `has-background-*` class has text that is readable on that colour, and text buttons in a coloured navbar or hero have the colour of the text around them.
- Inverted buttons without a colour and bold text in the heading of a panel are readable.
- `<div class="notification is-dark">` is readable on a light page. Bulma gives it dark text.
- The active tab of `is-toggle` keeps its fill while it has the focus (Buefy before 3.6).
- `glass`: a dropdown in a dialog opens over the whole screen on a phone, not inside the dialog.
- The clock of a clockpicker fills its dropdown.
- A part from left to right on a page from right to left: the thumb of a switch and the marker of a selected row are on the right side.
- Full screen dialogs have no round corners that show the page behind them.
- Dropdown items and side menu items no longer paint an opaque block on a frosted or gray surface.
- The shadow of a modal card follows its round corners, and the head of a dialog no longer casts a shadow on its body.
- Datepicker: the days inside a range, the ends of a range while it is being chosen, and days of another month have at least 4.5:1 contrast.
- Steps: number and icon of completed, current and upcoming steps are readable in every colour.
- `glass`: status text and links are readable on the strongest colours of the wash, and messages, light notifications, soft tags and fields are solid when people ask for less transparency.
- Slider thumbs and drag-and-drop upload fields have an edge of at least 3:1. In `glass`, so does the button-style upload without a colour, and in dark mode also that in `primary`, `link` and `danger` and the filled part of a slider in these colours.
- `fluent`, and `glass` in dark mode: muted text (menu labels, days outside the month) has at least 4.5:1 contrast.

### Changed

- **`fluent`, `glass` and `compact` change what `1rem` is**, because their text is 14px, 15px and 13px and Bulma sets that size on `<html>`. Sizes in `rem` in your own CSS and in other libraries get smaller too. `:root { --bulma-body-size: 1em }` keeps 16px.
- **The navbar of `compact` has tokens of its own**, because it is dark on a light page. Tokens that should reach it too go on `:root, .navbar`.
- **`fluent` has a new look.** It now also styles buttons, fields, checkboxes, switches, tabs, tables, menus, messages and notices. Text is 14px and controls are 32px high, so pages get denser. The accent and its settings stay. Other colours change: status colours (`danger` buttons among them), the greys, and in dark mode the page and the boxes.
- **`elevated` has a new look and its own colours.** It is warm and roomy: a cream page, warm shadows, a pine green accent instead of Bulma's turquoise and blue, 44px controls and tonal buttons.
- **`glass` has a new look and its own colours.** The page has a colour wash, cards are translucent on it, controls are capsules, and the accent is indigo. Every navbar is frosted and floats. The class `is-glass` is no longer needed and does nothing more; the manifest lists no opt-in classes.
- **The themes are larger**, because they now style controls too: one theme has about 82 to 97 KB (11 to 13 KB compressed). In 0.1.0 `elevated` had 5.6 KB, `glass` 12 KB and `fluent` 56 KB (1 to 5 KB compressed).
- `glass`: the colour wash is a fixed layer behind the page (`html::before`) instead of a background of `<html>`, which Safari on iOS cannot fix. An app that removes it sets `--buefy-page-image: none`.
- The accent tokens `--buefy-accent-h`, `-s` and `-l` work in all four themes. They are numbers without a unit, for example `256`, `60` and `59`. With `256deg` or `60%`, buttons become transparent.
- Disabled items of menus, dropdowns and navbars no longer get a fill under the pointer.
- `has-text-grey` is the muted text colour of the theme, readable in light and dark.
- `glass`: in dark mode `danger` is the same deep red as in light mode, with white text. As a text colour, `var(--bulma-danger)` is therefore darker there than before and hard to read. Use the class `has-text-danger`, which is the lighter red of an error message, or `hsl(var(--bulma-danger-h), var(--bulma-danger-s), var(--bulma-danger-on-scheme-l))`.
- **Load the theme after Buefy's CSS**, as the README always showed. A theme's selectors now weigh no more than Buefy's own, so `:root { --buefy-…: … }` and ordinary rules in your app win. `html:root:root:root:root:root` still works. Before, a theme also won when it was loaded first.
- All themes are built by one kit from one map of values each. `npm run test:difference` compares the results.
- The foot of a dialog has the same colour as the rest of the dialog in `elevated` and `fluent`.
- `fluent`: with a custom `$accent`, dark text on it is 6% instead of 3% light, and links use the lightest shade with enough contrast. In dark mode the palette shades (`has-text-primary-30`) are up to 1% lightness darker, two of their text shades up to 6%.
- A `data-theme` with a name of your own on `<html>`, other than `auto` and `system`, is light in a dark system too. Before, the theme mixed both.
- A dark or light part of the page has the focus ring offset of the theme.
- Glass contrast tests now include the toast's element opacity (tests only; no CSS change).
- The real-browser tests also run in Firefox (`BROWSER=firefox npm run test:cascade`, and a CI job). Visual regression and the `prefers-reduced-transparency` tests remain Chromium-only; WebKit is still untested.
- CI and publish workflows use `actions/*@v7`; Dependabot keeps dependencies and Actions current.

## [0.1.0] - 2026-11-10

First release.

### Added

- **Three themes**, each importable on its own:
  - `@buefy/themes/elevated`: keeps Bulma's colours; adds a four-level elevation
    scale, calmer motion, reduced-motion support and a visible focus ring.
  - `@buefy/themes/fluent`: neutral two-layer surfaces, a generated blue accent
    (lighter in dark mode), system font stack, tighter radii, hairline strokes,
    decelerate-in motion and frosted dropdown flyouts. Inspired by Microsoft's
    Fluent Design System; not affiliated with Microsoft.
  - `@buefy/themes/glass`: frosted dropdown flyouts, modal cards, neutral toasts
    and snackbars, plus an opt-in frosted navbar (`<nav class="navbar is-glass">`).
    Soft shadows and rounder corners. Page content and coloured toasts stay opaque.
- **`@buefy/themes`**: all three themes, scoped under `<html data-buefy-theme="NAME">`
  for switching at runtime. Inert until the attribute is set.
- **`@buefy/themes/manifest`**: machine-readable description (themes, imports,
  activation, every public token, sizes, accessibility guarantees).
- **Public token schema** of 19 `--buefy-*` custom properties (elevation, motion,
  focus, material, surface).
- **Sass route**: `@use "pkg:@buefy/themes[/theme]"`.
- Frosted surfaces fall back to solid without `backdrop-filter`, under
  `prefers-reduced-transparency`, and in forced-colors mode.

### Quality gates

- Contract test against the installed Buefy CSS (fails if an overridden selector or
  variable disappears upstream).
- Real-browser tests in light and dark: elevation, motion, focus rings, material,
  stylesheet-order independence, nested light/dark subtrees.
- Root entry verified to render exactly like each standalone entry, on every
  computed property of every element.
- WCAG AA contrast over worst-case black and white backdrops; axe-core audit of a
  component gallery; visual regression screenshots (desktop, mobile, RTL).
- Consumer tests: the packed tarball installed into a fresh project and used from
  Vite, CSS `@import`, Vite SSR, Sass, Node ESM and TypeScript.
- Size budget enforced in CI.

### Known limitations

See the "Limitations" section of the README.
