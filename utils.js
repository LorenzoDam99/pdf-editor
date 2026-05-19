// ===================================================================
// Utilities: id, clamp, color conversions, history (undo/redo)
// ===================================================================

const newId = () => 'o_' + Math.random().toString(36).slice(2, 9);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

const hexToRgb = (hex) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 };
};

const rgbToHex = ({ r, g, b }) => {
  const t = (v) => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0');
  return '#' + t(r) + t(g) + t(b);
};

// ----------- File helpers -----------
const fileToArrayBuffer = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsArrayBuffer(file);
});

const fileToDataURL = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

const loadHTMLImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => resolve(img);
  img.onerror = reject;
  img.src = src;
});

// ----------- Default object factory -----------
const defaultObject = (type, x, y) => {
  const id = newId();
  const base = { id, type, x, y, w: 100, h: 100, rotation: 0, opacity: 1 };
  if (type === 'text') {
    return {
      ...base, w: 220, h: 60,
      text: 'Testo',
      fontSize: 24,
      fontFamily: 'Helvetica',
      bold: false,
      italic: false,
      align: 'left',
      color: '#1a1a1a',
    };
  }
  if (type === 'rect') {
    return { ...base, w: 160, h: 100, fill: '#1f2937', stroke: 'none', strokeWidth: 0 };
  }
  if (type === 'erase') {
    return { ...base, w: 160, h: 60, fill: '#ffffff' };
  }
  if (type === 'image') {
    return { ...base, w: 200, h: 140, src: null, name: '' };
  }
  if (type === 'crop') {
    // Stored once per page — represents the visible region after export
    return { ...base, w: 400, h: 400 };
  }
  return base;
};

// ----------- Snap helper for alignment guides -----------
// Returns adjusted x/y plus visible guide segments (in page-px coords)
const computeSnap = (target, others, tolerance = 6) => {
  const targets = {
    x: [target.x, target.x + target.w / 2, target.x + target.w],
    y: [target.y, target.y + target.h / 2, target.y + target.h],
  };
  let snapDx = 0, snapDy = 0;
  let bestX = tolerance + 1, bestY = tolerance + 1;
  const guides = { v: null, h: null };
  for (const o of others) {
    const oxs = [o.x, o.x + o.w / 2, o.x + o.w];
    const oys = [o.y, o.y + o.h / 2, o.y + o.h];
    for (const tx of targets.x) {
      for (const ox of oxs) {
        const d = ox - tx;
        if (Math.abs(d) < bestX) { bestX = Math.abs(d); snapDx = d; guides.v = ox; }
      }
    }
    for (const ty of targets.y) {
      for (const oy of oys) {
        const d = oy - ty;
        if (Math.abs(d) < bestY) { bestY = Math.abs(d); snapDy = d; guides.h = oy; }
      }
    }
  }
  return {
    dx: bestX <= tolerance ? snapDx : 0,
    dy: bestY <= tolerance ? snapDy : 0,
    guideV: bestX <= tolerance ? guides.v : null,
    guideH: bestY <= tolerance ? guides.h : null,
  };
};

window.PDFEdUtils = {
  newId, clamp, hexToRgb, rgbToHex,
  fileToArrayBuffer, fileToDataURL, loadHTMLImage,
  defaultObject, computeSnap,
};
