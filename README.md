# PDF Editor — Browser-based PDF Modifier

A lightweight, zero-install PDF editor that runs entirely in the browser. Load a PDF, add text, images, shapes, and annotations, then download the modified file — no server, no backend, no signup.

![Stack](https://img.shields.io/badge/React-18-blue) ![Stack](https://img.shields.io/badge/pdf--lib-1.17-red) ![Stack](https://img.shields.io/badge/PDF.js-4.7-orange) ![Stack](https://img.shields.io/badge/no%20build%20step-✓-green)

---

## Features

| Tool | Description |
|------|-------------|
| **Select** `V` | Move, resize, and rotate any object with snap guides |
| **Text** `T` | Add text with custom font, size, color, bold/italic, alignment |
| **Image** `I` | Insert images (PNG, JPEG) that scale to fit |
| **Rectangle** `R` | Draw filled/stroked rectangles with opacity control |
| **Erase** `E` | Cover existing PDF content with a solid color block |
| **Crop** `C` | Define a visible region (PDF CropBox) per page |

**Additional capabilities:**
- Undo / Redo (up to 50 steps) — `Ctrl+Z` / `Ctrl+Shift+Z`
- Per-page edits with full page navigation and thumbnail strip
- Zoom 40%–300%
- Smart alignment snap guides when dragging objects
- Print directly from the browser
- Download modified PDF preserving original content quality

---

## Getting Started

No installation required. Just open `index.html` in any modern browser:

```bash
# Clone the repo
git clone https://github.com/LorenzoDam99/pdf-editor.git
cd pdf-editor

# Open directly in browser (no server needed)
start index.html        # Windows
open index.html         # macOS
xdg-open index.html     # Linux
```

Or serve it locally for a cleaner experience:

```bash
npx serve .
# → http://localhost:3000
```

---

## How It Works

```
Load PDF
   ↓
PDF.js renders each page to a <canvas> element
   ↓
User adds/moves/resizes objects on an overlay layer
   ↓
State stored in React: { [pageNum]: [objects] }
   ↓
"Download PDF" → pdf-lib reconstructs the document
   ↓ 
Original pages + new objects → modified .pdf download
```

Two separate copies of the original PDF bytes are kept in memory: one for PDF.js (rendering) and one for pdf-lib (export), so the original is never mutated.

---

## Tech Stack

| Library | Version | Role |
|---------|---------|------|
| [React](https://react.dev) | 18.3.1 | UI framework |
| [Babel Standalone](https://babeljs.io) | 7.29.0 | In-browser JSX transpilation |
| [PDF.js](https://mozilla.github.io/pdf.js/) | 4.7.76 | Render PDF pages to canvas |
| [pdf-lib](https://pdf-lib.js.org) | 1.17.1 | Construct and export modified PDF |

All loaded via CDN — no `npm install`, no build step.

---

## Project Structure

```
pdf-editor/
├── index.html              # Main app — open this in your browser
├── app.jsx                 # Main App component (modular reference)
├── canvas-view.jsx         # Canvas rendering & drag/resize interactions
├── pdf-export.jsx          # PDF export logic (coord transform + rendering)
├── properties-panel.jsx    # Right-side properties editor
├── icons.jsx               # SVG icon library
├── utils.js                # Shared utilities (snap, color, file I/O, defaults)
├── styles.css              # Full stylesheet with CSS design tokens
└── design_bundle/          # Original design handoff artifacts
```

> **Note:** `index.html` is the canonical, self-contained working version. The `.jsx` files are modularized references of the same logic.

---

## Known Limitations

- **PDF forms & annotations**: interactive form fields and existing annotations in the source PDF are not preserved on export — only the visual page content is.
- **Fonts**: only 3 standard PDF fonts available (Helvetica, Times-Roman, Courier). Custom font embedding is not yet supported.
- **Text wrapping**: basic word-wrap only; no hyphenation, no CJK, no RTL support.
- **Image formats**: PNG and JPEG work reliably; WebP, HEIF, and GIF may fall back to canvas rasterization.
- **Large documents**: thumbnail generation for 100+ page PDFs can be slow (no lazy loading yet).
- **Mobile**: touch events work, but the UI is optimized for desktop.

---

## Browser Support

Any modern browser with ES6, FileReader API, and Canvas support:

- Chrome / Edge 90+
- Firefox 90+
- Safari 15+

---

## License

MIT
