// ===================================================================
// PDF export: composes original PDF + page objects into new PDF
// ===================================================================
(function() {
const { PDFDocument, StandardFonts, rgb, degrees } = PDFLib;

// Convert UI hex to pdf-lib rgb (0-1)
const hexToPdfRgb = (hex) => {
  const c = window.PDFEdUtils.hexToRgb(hex);
  return rgb(c.r, c.g, c.b);
};

// Map UI font choice to pdf-lib StandardFont
const pickFont = (family, bold, italic) => {
  if (family === 'Times-Roman') {
    if (bold && italic) return StandardFonts.TimesRomanBoldItalic;
    if (bold) return StandardFonts.TimesRomanBold;
    if (italic) return StandardFonts.TimesRomanItalic;
    return StandardFonts.TimesRoman;
  }
  if (family === 'Courier') {
    if (bold && italic) return StandardFonts.CourierBoldOblique;
    if (bold) return StandardFonts.CourierBold;
    if (italic) return StandardFonts.CourierOblique;
    return StandardFonts.Courier;
  }
  // Helvetica
  if (bold && italic) return StandardFonts.HelveticaBoldOblique;
  if (bold) return StandardFonts.HelveticaBold;
  if (italic) return StandardFonts.HelveticaOblique;
  return StandardFonts.Helvetica;
};

// Draw text wrapped, mimicking textarea behavior
const drawWrappedText = (page, text, font, fontSize, x, yTop, w, color, align, pageH) => {
  // Top-left coordinate of text box; wrap at width w; lines drawn top-down
  const lines = [];
  const paragraphs = (text || '').split('\n');
  for (const p of paragraphs) {
    if (!p) { lines.push(''); continue; }
    const words = p.split(' ');
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      const wWidth = font.widthOfTextAtSize(test, fontSize);
      if (wWidth > w && line) {
        lines.push(line);
        line = word;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
  }

  const lineHeight = fontSize * 1.2;
  const ascent = fontSize * 0.85;
  let yCursor = pageH - yTop - ascent;
  for (const ln of lines) {
    const lineWidth = font.widthOfTextAtSize(ln, fontSize);
    let xLine = x;
    if (align === 'center') xLine = x + (w - lineWidth) / 2;
    else if (align === 'right') xLine = x + (w - lineWidth);
    page.drawText(ln, { x: xLine, y: yCursor, size: fontSize, font, color });
    yCursor -= lineHeight;
  }
};

// Embed an image (PNG or JPEG) given a data URL or fetched bytes
const embedImageFromSrc = async (pdfDoc, src) => {
  // dataURL: "data:image/png;base64,...."
  let bytes, mime;
  if (src.startsWith('data:')) {
    const [meta, b64] = src.split(',');
    mime = meta.match(/data:(image\/[^;]+)/)[1];
    bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  } else {
    const resp = await fetch(src);
    mime = resp.headers.get('content-type') || 'image/png';
    bytes = new Uint8Array(await resp.arrayBuffer());
  }
  if (mime.includes('jpeg') || mime.includes('jpg')) {
    return await pdfDoc.embedJpg(bytes);
  }
  if (mime.includes('png')) {
    return await pdfDoc.embedPng(bytes);
  }
  // Fallback: rasterize on canvas to PNG
  const img = await window.PDFEdUtils.loadHTMLImage(src);
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  const png = c.toDataURL('image/png').split(',')[1];
  return await pdfDoc.embedPng(Uint8Array.from(atob(png), ch => ch.charCodeAt(0)));
};

// Main export
async function exportEditedPdf({ originalBytes, pageEdits, pageDimsMap, cropMap }) {
  // pageEdits: { [pageNum]: object[] }
  // pageDimsMap: { [pageNum]: {renderW, renderH, ptW, ptH, scale} }
  // cropMap: { [pageNum]: {x,y,w,h} | null } in render px
  const pdfDoc = await PDFDocument.load(originalBytes);
  const fontCache = new Map();
  const ensureFont = async (key) => {
    if (fontCache.has(key)) return fontCache.get(key);
    const f = await pdfDoc.embedFont(key);
    fontCache.set(key, f);
    return f;
  };

  const pages = pdfDoc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const pageNum = i + 1;
    const page = pages[i];
    const { width: pageW, height: pageH } = page.getSize();
    const dims = pageDimsMap[pageNum];
    // scaleR: render px per PDF point. If page wasn't rendered, fallback to 1.
    const scaleR = dims ? (dims.renderW / pageW) : 1;

    const objs = pageEdits[pageNum] || [];
    // Render erase first, then rect, then images, then text? Use insertion order — already top-to-bottom.
    for (const o of objs) {
      // Convert render-px → PDF points
      const px = o.x / scaleR;
      const py = o.y / scaleR;
      const pw = o.w / scaleR;
      const ph = o.h / scaleR;
      const pdfX = px;
      const pdfYTop = py;
      const pdfYBottom = pageH - (pdfYTop + ph);

      const opacity = o.opacity ?? 1;
      const rotation = -(o.rotation || 0);

      if (o.type === 'rect' || o.type === 'erase') {
        const fill = o.fill || (o.type === 'erase' ? '#ffffff' : '#000000');
        const opts = {
          x: pdfX, y: pdfYBottom, width: pw, height: ph,
          color: hexToPdfRgb(fill),
          opacity,
        };
        if (o.stroke && o.stroke !== 'none' && o.strokeWidth > 0) {
          opts.borderColor = hexToPdfRgb(o.stroke);
          opts.borderWidth = o.strokeWidth / scaleR;
        }
        if (o.rotation) opts.rotate = degrees(rotation);
        page.drawRectangle(opts);
      } else if (o.type === 'text') {
        const fontKey = pickFont(o.fontFamily, o.bold, o.italic);
        const font = await ensureFont(fontKey);
        const fontSize = o.fontSize / scaleR;
        drawWrappedText(
          page, o.text, font, fontSize,
          pdfX, pdfYTop, pw,
          hexToPdfRgb(o.color || '#000'),
          o.align || 'left',
          pageH
        );
      } else if (o.type === 'image' && o.src) {
        const img = await embedImageFromSrc(pdfDoc, o.src);
        const opts = {
          x: pdfX, y: pdfYBottom, width: pw, height: ph,
          opacity,
        };
        if (o.rotation) opts.rotate = degrees(rotation);
        page.drawImage(img, opts);
      }
    }

    // Crop: setCropBox to the cropped region
    const crop = cropMap[pageNum];
    if (crop) {
      const cx = crop.x / scaleR;
      const cy = crop.y / scaleR;
      const cw = crop.w / scaleR;
      const ch = crop.h / scaleR;
      const pdfCropY = pageH - (cy + ch);
      page.setCropBox(cx, pdfCropY, cw, ch);
    }
  }

  const bytes = await pdfDoc.save();
  return bytes;
}

window.exportEditedPdf = exportEditedPdf;
})();
