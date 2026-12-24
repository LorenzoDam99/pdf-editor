# PDF Editor

**English** · [Italiano](README.it.md)

A PDF editor that runs entirely in the browser. Open a PDF, add text, images and shapes, crop pages, or combine pages from several files, then download the result. Your files never leave your device.

**[Try it online](https://lorenzodam99.github.io/pdf-editor/)**. No PDF at hand? Click *Try an example*.

![PDF Editor](docs/screenshot.jpg)

## Features

**Editor**

| Tool | Key | What it does |
|---|---|---|
| Select | `V` | Move and resize elements, with alignment guides |
| Text | `T` | Font, size, color, bold, italic, alignment |
| Image | `I` | Insert PNG, JPEG and other browser-supported images |
| Shape | `R` | Filled or outlined rectangles |
| Cover | `E` | Cover existing content with a solid color |
| Crop | `C` | Set the visible area of a page |

- Position, size, rotation and opacity can be set numerically
- Undo and redo, up to 50 steps (`Ctrl+Z` / `Ctrl+Shift+Z`)
- Page thumbnails, zoom from 20% to 300%, printing
- Works on rotated and already cropped pages

**Collage**

- Load several PDFs and pick the pages you need
- Reorder them by drag and drop and download a single document

It works with mouse, keyboard and touch, on computers, tablets and phones. The interface is available in English and Italian.

## Run it locally

There is nothing to install or build. Clone the repository and open `index.html` in a recent browser. An internet connection is needed, because the libraries are loaded from a CDN.

```bash
git clone https://github.com/LorenzoDam99/pdf-editor.git
```

## How it works

1. PDF.js draws each page on a canvas.
2. The elements you add live on a layer above it and are stored in page points, so they do not depend on the zoom level.
3. On download, pdf-lib writes them into a copy of the original PDF. Existing content is not re-rendered, so its quality does not change.

Built with React 18, PDF.js and pdf-lib. The whole app is in `index.html`.

## Limits

- **Cover does not delete.** The covered text stays in the file and can still be copied. Do not use it to hide confidential data.
- Text uses the three standard PDF font families (Helvetica, Times, Courier). Characters they do not include, such as arrows or emoji, are reported before the export.
- On phones there are no resize handles on the sides of an element, only on the corners. Exact sizes can be typed in.
