<div align="center">
  <img src="./assets/icon.svg" width="80" height="80" alt="PixRuler" />
  <h1>PixRuler</h1>
  <p>Measure pixels, inspect colors, and mark up UI screenshots directly in the browser.</p>

  <p>
    <a href="https://pixruler.vercel.app">
      <img src="https://img.shields.io/badge/demo-pixruler.vercel.app-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="Live Demo" />
    </a>
    <img src="https://img.shields.io/badge/modules-Vanilla_ES-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="Vanilla ES Modules" />
    <img src="https://img.shields.io/badge/dependencies-zero-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="Zero Dependencies" />
    <img src="https://img.shields.io/badge/canvas-HTML5_2D-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="HTML5 Canvas 2D" />
    <img src="https://img.shields.io/badge/session-RAM_(sessionStorage)-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="sessionStorage RAM Persistence" />
    <a href="https://vercel.com">
      <img src="https://img.shields.io/badge/deploy-Vercel-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="Deployed on Vercel" />
    </a>
    <a href="./LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-F4F4F6?style=flat-square&labelColor=18181B&color=27272A" alt="MIT License" />
    </a>
  </p>
</div>

---

## Features

- **Smart Color Snap (`S`)** — perceptual edge snapping to nearby color transitions while measuring (`Alt` temporarily bypasses snap).
- **Auto-Gap Rays** — `Ctrl+RMB` measures the nearest horizontal or vertical gap between UI elements; `Ctrl+Shift+RMB` measures both axes at once.
- **Measurement & Annotation Tools** — Line (`L`), Freehand Draw (`P`) with configurable color and width (`1.5 / 2.5 / 4 / 6 px`), Box `W×H` (`M`), Text Notes (`T`), Select & Edit (`V`), and Hand Pan (`H`).
- **Collision-Free Labels** — 2-pass zoom-adaptive pill placement with leader hairlines and edge clamping so measurements stay readable at any zoom level.
- **11×11 Pixel Loupe & Color Inspector** — live magnified pixel grid with coordinates (`X`, `Y`), one-click `HEX` / `RGB` copy, HSV color picker, preset swatches, and canvas eyedropper.
- **Right Inspector Panel** — GPU-composited slide-over panel with collapse/expand toggle (`\`), measurement list, per-item visibility/copy/delete controls, and undo/redo history.
- **Viewport Controls** — default `85%` zoom with smooth range from `25%` to `6400%`, Fit to Window (`Shift+1` / `Ctrl+0`), and pixel grid overlay at zoom `≥ 600%`.
- **In-Tab Session Persistence** — image, measurements, undo stack (up to 15 steps), zoom/pan, active tool, color, stroke width, view toggles, and panel state survive page and server reloads in RAM via `sessionStorage` (no `localStorage` or `IndexedDB`; cleared automatically when the tab closes).

## Commands & Quick Start

PixRuler uses native ES modules, so serve the folder over HTTP instead of opening `index.html` via `file://`.

```bash
# Clone the repository
git clone https://github.com/saymonpolicity/pixruler.git
cd pixruler

# Run locally with Python
python -m http.server 8080

# Or with Node.js
npx serve . -l 8080

# Or with PHP
php -S 127.0.0.1:8080
```

Then open [http://localhost:8080](http://localhost:8080).

### Syntax Check

Verify all ES modules with Node.js:

```bash
node --check src/*.js
```

On Windows PowerShell:

```powershell
Get-ChildItem .\src\*.js | ForEach-Object { node --check $_.FullName }
```

### Deployment

Production is hosted on Vercel at **[https://pixruler.vercel.app](https://pixruler.vercel.app)** and deploys automatically on every push to `main`.

To deploy manually with Vercel CLI:

```bash
vercel --prod
```

## Controls & Shortcuts

### Mouse

| Action | Control |
| --- | --- |
| Pan canvas | `LMB` drag (or hold `Space` + drag, or middle-click drag) |
| Measure / Draw / Place note | `RMB` click or drag |
| Auto-Gap ray (nearest axis) | `Ctrl+RMB` (Line tool) |
| Auto-Gap rays (both axes) | `Ctrl+Shift+RMB` (Line tool) |
| Zoom at cursor | `Wheel` |
| Edit text note | `Double-Click` (Select tool) |
| Load image | `Ctrl+V` paste, drag & drop anywhere, or **Open** button |

### Keyboard

| Shortcut | Action |
| --- | --- |
| `L` | Line measurement tool |
| `P` | Freehand Draw tool |
| `M` | Box `W×H` measurement tool |
| `T` | Text Note tool |
| `V` | Select & Edit tool |
| `H` | Hand (Pan) tool |
| `S` | Toggle Smart Color Snap |
| `G` | Toggle Pixel Grid (`≥ 600%` zoom) |
| `X` | Toggle Crosshair & Axis Coordinates |
| `Tab` | Hide / Show all measurements |
| `\` | Collapse / Expand right inspector panel |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |
| `Shift+1` / `Ctrl+0` | Fit image to window |
| `Shift+H` | Hide / Show selected measurement |
| `Delete` / `Backspace` | Delete selected measurement |
| `Arrow Keys` | Nudge selected measurement by `1px` (`+ Shift` for `10px`) |
| `Space` (hold) | Temporary pan cursor |
| `Alt` (hold) | Bypass Smart Color Snap |
| `Esc` | Close popover, cancel draft, exit eyedropper, or deselect |

## Project Structure

```text
pixruler/
├── index.html              # Application shell and UI markup
├── assets/
│   └── icon.svg            # Monochrome app icon
├── styles/
│   ├── tokens.css          # Monochrome design tokens, typography, variables
│   ├── layout.css          # Topbar, workspace, canvas, collapsible sidebar
│   ├── inspector.css       # Loupe, pixel fields, measurement cards
│   ├── controls.css        # Bottom tool dock, color popover, swatches
│   └── overlays.css        # Empty state, drop overlay, banners, tooltip, toast
└── src/
    ├── state.js            # Constants, DOM refs, canvas contexts, app state
    ├── session.js          # sessionStorage persistence & image restore
    ├── utils.js            # Helpers, undo stack, color math, formatting
    ├── coords.js           # Screen/image transforms, pan clamping, snapping
    ├── snap.js             # Smart Color Snap & Auto-Gap ray calculation
    ├── loupe.js            # 11×11 magnified pixel loupe and color readout
    ├── hit-test.js         # Hit testing for lines, boxes, strokes, notes
    ├── renderer.js         # Canvas renderer and 2-pass pill layout engine
    ├── viewport.js         # Zoom, reset (85%), fit-to-view, canvas resize
    ├── ui.js               # Sidebar, tool dock, list cards, undo/redo, tooltips
    ├── color-picker.js     # HSV picker, swatches, stroke width, eyedropper
    ├── image-loader.js     # File input, clipboard paste, drag & drop loader
    ├── canvas-events.js    # Pointer, wheel, drag, draw, and resize handlers
    ├── shortcuts.js        # Keyboard shortcuts and modifier state
    └── main.js             # App initialization and session restore wiring
```

## License

Released under the [MIT License](./LICENSE).
