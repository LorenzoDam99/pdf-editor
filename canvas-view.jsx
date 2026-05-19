// ===================================================================
// Canvas view: renders current PDF page to canvas + editable overlay
// ===================================================================
// Wrapped in IIFE to keep top-level identifiers from clashing with
// other Babel-transpiled scripts on the page.
(function() {
const { useEffect, useRef, useState } = React;
const { computeSnap, defaultObject } = window.PDFEdUtils;

function CanvasView({
  pdfDoc, currentPage, zoom, pageObjects, setPageObjects,
  selectedId, setSelectedId, tool, setTool, onAddObject, pageDims, setPageDims,
  onAddImageAt, cropRect, setCropRect,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const overlayRef = useRef(null);
  const [drawing, setDrawing] = useState(null); // {startX, startY, x, y, w, h}
  const [dragging, setDragging] = useState(null);
  const [resizing, setResizing] = useState(null);
  const [snapGuides, setSnapGuides] = useState({ v: null, h: null });
  const [editingTextId, setEditingTextId] = useState(null);

  // Render PDF page to canvas
  useEffect(() => {
    if (!pdfDoc) return;
    let cancelled = false;
    (async () => {
      const page = await pdfDoc.getPage(currentPage);
      const viewport = page.getViewport({ scale: zoom });
      if (cancelled) return;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const dpr = window.devicePixelRatio || 1;
      canvas.width = viewport.width * dpr;
      canvas.height = viewport.height * dpr;
      canvas.style.width = viewport.width + 'px';
      canvas.style.height = viewport.height + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewport.width, viewport.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      // Page dims in PDF points (used for export)
      const pdfViewport = page.getViewport({ scale: 1 });
      setPageDims({
        renderW: viewport.width, renderH: viewport.height,
        ptW: pdfViewport.width, ptH: pdfViewport.height,
        scale: zoom,
      });
    })();
    return () => { cancelled = true; };
  }, [pdfDoc, currentPage, zoom]);

  // Pointer helpers
  const getOverlayPoint = (e) => {
    const rect = overlayRef.current.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  // Begin draw / select / drag on overlay click
  const onOverlayPointerDown = (e) => {
    if (e.target !== overlayRef.current) return; // hit object — handled elsewhere
    const p = getOverlayPoint(e);
    if (tool === 'select') {
      setSelectedId(null);
      return;
    }
    if (tool === 'text') {
      const o = defaultObject('text', p.x, p.y);
      onAddObject(o);
      setSelectedId(o.id);
      setTool('select');
      setEditingTextId(o.id);
      return;
    }
    if (tool === 'image') {
      // handled by upload button; clicking canvas with image tool drops via input
      const evt = new CustomEvent('pdfed:requestImage', { detail: { x: p.x, y: p.y } });
      window.dispatchEvent(evt);
      return;
    }
    // rect / erase / crop — drag to draw
    setDrawing({ startX: p.x, startY: p.y, x: p.x, y: p.y, w: 0, h: 0 });
  };

  const onOverlayPointerMove = (e) => {
    if (!drawing) return;
    const p = getOverlayPoint(e);
    const x = Math.min(drawing.startX, p.x);
    const y = Math.min(drawing.startY, p.y);
    const w = Math.abs(p.x - drawing.startX);
    const h = Math.abs(p.y - drawing.startY);
    setDrawing({ ...drawing, x, y, w, h });
  };

  const onOverlayPointerUp = () => {
    if (!drawing) return;
    if (drawing.w > 4 && drawing.h > 4) {
      if (tool === 'crop') {
        setCropRect({ x: drawing.x, y: drawing.y, w: drawing.w, h: drawing.h });
        setTool('select');
      } else {
        const o = defaultObject(tool, drawing.x, drawing.y);
        o.w = drawing.w; o.h = drawing.h;
        onAddObject(o);
        setSelectedId(o.id);
        setTool('select');
      }
    }
    setDrawing(null);
  };

  // Drag object
  const onObjectPointerDown = (e, obj) => {
    e.stopPropagation();
    setSelectedId(obj.id);
    if (tool !== 'select') return;
    if (editingTextId === obj.id) return;
    const start = getOverlayPoint(e);
    setDragging({ id: obj.id, startX: start.x, startY: start.y, origX: obj.x, origY: obj.y });
  };

  // Resize handle
  const onHandlePointerDown = (e, obj, dir) => {
    e.stopPropagation();
    const start = getOverlayPoint(e);
    setResizing({ id: obj.id, dir, startX: start.x, startY: start.y, orig: { ...obj } });
  };

  useEffect(() => {
    const onMove = (e) => {
      if (dragging) {
        const p = getOverlayPoint(e);
        const dx = p.x - dragging.startX;
        const dy = p.y - dragging.startY;
        setPageObjects((prev) => prev.map((o) => {
          if (o.id !== dragging.id) return o;
          let nx = dragging.origX + dx;
          let ny = dragging.origY + dy;
          // Snap
          const others = prev.filter(x => x.id !== dragging.id);
          const target = { ...o, x: nx, y: ny };
          const snap = computeSnap(target, others);
          nx += snap.dx; ny += snap.dy;
          setSnapGuides({ v: snap.guideV, h: snap.guideH });
          return { ...o, x: nx, y: ny };
        }));
      } else if (resizing) {
        const p = getOverlayPoint(e);
        const dx = p.x - resizing.startX;
        const dy = p.y - resizing.startY;
        setPageObjects((prev) => prev.map((o) => {
          if (o.id !== resizing.id) return o;
          let { x, y, w, h } = resizing.orig;
          const dir = resizing.dir;
          if (dir.includes('r')) w = Math.max(8, resizing.orig.w + dx);
          if (dir.includes('b')) h = Math.max(8, resizing.orig.h + dy);
          if (dir.includes('l')) { w = Math.max(8, resizing.orig.w - dx); x = resizing.orig.x + (resizing.orig.w - w); }
          if (dir.includes('t')) { h = Math.max(8, resizing.orig.h - dy); y = resizing.orig.y + (resizing.orig.h - h); }
          return { ...o, x, y, w, h };
        }));
      }
    };
    const onUp = () => {
      setDragging(null);
      setResizing(null);
      setSnapGuides({ v: null, h: null });
    };
    if (dragging || resizing) {
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
    }
  }, [dragging, resizing]);

  // Keyboard delete + arrow nudge
  useEffect(() => {
    const onKey = (e) => {
      if (!selectedId) return;
      if (editingTextId) return;
      if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        setPageObjects((prev) => prev.filter(o => o.id !== selectedId));
        setSelectedId(null);
        e.preventDefault();
      } else if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        const step = e.shiftKey ? 10 : 1;
        setPageObjects((prev) => prev.map(o => {
          if (o.id !== selectedId) return o;
          if (e.key === 'ArrowUp') return { ...o, y: o.y - step };
          if (e.key === 'ArrowDown') return { ...o, y: o.y + step };
          if (e.key === 'ArrowLeft') return { ...o, x: o.x - step };
          if (e.key === 'ArrowRight') return { ...o, x: o.x + step };
          return o;
        }));
        e.preventDefault();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, editingTextId]);

  if (!pdfDoc) return null;

  const cursor = tool === 'select' ? 'default' : (tool === 'text' ? 'text' : 'crosshair');

  return (
    <div className="page-stage" ref={wrapRef} style={{ cursor }}>
      <div className="page-status">
        Pagina {currentPage} · {Math.round(pageDims.ptW || 0)}×{Math.round(pageDims.ptH || 0)} pt · zoom {Math.round(zoom * 100)}%
      </div>
      <canvas ref={canvasRef} />
      <div
        className="overlay"
        ref={overlayRef}
        onPointerDown={onOverlayPointerDown}
        onPointerMove={onOverlayPointerMove}
        onPointerUp={onOverlayPointerUp}
        style={{ cursor }}
      >
        {pageObjects.map((o) => (
          <ObjectView
            key={o.id}
            obj={o}
            selected={o.id === selectedId}
            isEditingText={editingTextId === o.id}
            onPointerDown={onObjectPointerDown}
            onHandleDown={onHandlePointerDown}
            onTextChange={(text) => setPageObjects(prev => prev.map(x => x.id === o.id ? { ...x, text } : x))}
            onStartEdit={() => setEditingTextId(o.id)}
            onEndEdit={() => setEditingTextId(null)}
          />
        ))}

        {cropRect && (
          <div className="obj obj-crop" style={{ left: cropRect.x, top: cropRect.y, width: cropRect.w, height: cropRect.h }} />
        )}

        {drawing && drawing.w > 0 && (
          <div className="draw-rect" style={{ left: drawing.x, top: drawing.y, width: drawing.w, height: drawing.h }} />
        )}

        {snapGuides.v != null && <div className="snap-guide v" style={{ left: snapGuides.v }} />}
        {snapGuides.h != null && <div className="snap-guide h" style={{ top: snapGuides.h }} />}
      </div>
    </div>
  );
}

function ObjectView({ obj, selected, isEditingText, onPointerDown, onHandleDown, onTextChange, onStartEdit, onEndEdit }) {
  const style = {
    left: obj.x, top: obj.y, width: obj.w, height: obj.h,
    transform: obj.rotation ? `rotate(${obj.rotation}deg)` : undefined,
    opacity: obj.opacity ?? 1,
  };
  let inner = null;
  if (obj.type === 'text') {
    Object.assign(style, {
      fontSize: obj.fontSize, fontFamily: obj.fontFamily, color: obj.color,
      fontWeight: obj.bold ? 700 : 400, fontStyle: obj.italic ? 'italic' : 'normal',
      textAlign: obj.align, lineHeight: 1.2,
      justifyContent: obj.align === 'center' ? 'center' : (obj.align === 'right' ? 'flex-end' : 'flex-start'),
    });
    inner = isEditingText ? (
      <textarea
        className="text-inner"
        value={obj.text}
        autoFocus
        onChange={(e) => onTextChange(e.target.value)}
        onBlur={onEndEdit}
        style={{ textAlign: obj.align }}
      />
    ) : (
      <div className="text-inner" style={{ textAlign: obj.align }}>{obj.text}</div>
    );
  } else if (obj.type === 'image') {
    inner = obj.src
      ? <img src={obj.src} alt="" />
      : <div className="ph">immagine</div>;
  } else if (obj.type === 'rect') {
    Object.assign(style, {
      background: obj.fill,
      border: obj.stroke && obj.stroke !== 'none' ? `${obj.strokeWidth || 1}px solid ${obj.stroke}` : 'none',
    });
  } else if (obj.type === 'erase') {
    Object.assign(style, { background: obj.fill || '#ffffff' });
  }
  return (
    <div
      className={`obj obj-${obj.type} ${selected ? 'is-selected' : ''} ${isEditingText ? 'is-editing' : ''}`}
      style={style}
      onPointerDown={(e) => onPointerDown(e, obj)}
      onDoubleClick={() => obj.type === 'text' && onStartEdit()}
    >
      {inner}
      {selected && (
        <div className="handles">
          {['tl','t','tr','r','br','b','bl','l'].map(d => (
            <div key={d} className={`handle ${d}`} onPointerDown={(e) => onHandleDown(e, obj, d)} />
          ))}
        </div>
      )}
    </div>
  );
}

window.CanvasView = CanvasView;
})();
