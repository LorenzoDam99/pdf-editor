// ===================================================================
// Main app shell: top bar, toolbar, canvas, properties, page strip
// ===================================================================
(function() {
const { useState, useEffect, useRef, useCallback } = React;
const { CanvasView, PropertiesPanel, Icon, exportEditedPdf } = window;

const TOOLS = [
  { id: 'select', label: 'Seleziona', shortcut: 'V', icon: () => <Icon.Cursor /> },
  { id: 'text', label: 'Testo', shortcut: 'T', icon: () => <Icon.Text /> },
  { id: 'image', label: 'Immagine', shortcut: 'I', icon: () => <Icon.Image /> },
  { id: 'rect', label: 'Forma', shortcut: 'R', icon: () => <Icon.Rect /> },
  { id: 'erase', label: 'Cancella', shortcut: 'E', icon: () => <Icon.Erase /> },
  { id: 'crop', label: 'Ritaglia', shortcut: 'C', icon: () => <Icon.Crop /> },
];

// PDF.js worker setup
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.7.76/build/pdf.worker.min.mjs';

function App() {
  const [pdfDoc, setPdfDoc] = useState(null);
  const [originalBytes, setOriginalBytes] = useState(null);
  const [fileName, setFileName] = useState('');
  const [totalPages, setTotalPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoom, setZoom] = useState(1.25);
  const [tool, setTool] = useState('select');
  const [selectedId, setSelectedId] = useState(null);
  const [pageEdits, setPageEdits] = useState({}); // { [pageNum]: object[] }
  const [cropMap, setCropMap] = useState({}); // { [pageNum]: {x,y,w,h} | null }
  const [pageDims, setPageDims] = useState({});
  const [history, setHistory] = useState({ past: [], future: [] });
  const [loading, setLoading] = useState(null);
  const [toast, setToast] = useState(null);
  const [thumbs, setThumbs] = useState({});

  const fileInputRef = useRef(null);
  const imageInputRef = useRef(null);
  const pendingImagePos = useRef(null);

  const showToast = (msg, type = 'default') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 2200);
  };

  // ----- File loading -----
  const loadFile = async (file) => {
    if (!file) return;
    setLoading('Caricamento PDF...');
    try {
      const buf = await window.PDFEdUtils.fileToArrayBuffer(file);
      // Keep TWO copies: one for pdf.js (it transfers/detaches its buffer),
      // one preserved for export with pdf-lib.
      const exportCopy = buf.slice(0);
      const renderCopy = buf.slice(0);
      const doc = await pdfjsLib.getDocument({ data: renderCopy }).promise;
      setPdfDoc(doc);
      setOriginalBytes(new Uint8Array(exportCopy));
      setFileName(file.name);
      setTotalPages(doc.numPages);
      setCurrentPage(1);
      setPageEdits({});
      setCropMap({});
      setHistory({ past: [], future: [] });
      setSelectedId(null);
      // Generate thumbnails (low-res)
      const thumbsObj = {};
      for (let i = 1; i <= doc.numPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 0.2 });
        const c = document.createElement('canvas');
        c.width = vp.width; c.height = vp.height;
        await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
        thumbsObj[i] = c.toDataURL('image/png');
      }
      setThumbs(thumbsObj);
      showToast('PDF caricato', 'success');
    } catch (err) {
      console.error(err);
      showToast('Errore nel caricamento del PDF', 'error');
    } finally {
      setLoading(null);
    }
  };

  // ----- History -----
  const pushHistory = useCallback((state) => {
    setHistory((h) => ({ past: [...h.past, state].slice(-50), future: [] }));
  }, []);

  const captureSnapshot = () => ({ pageEdits: JSON.parse(JSON.stringify(pageEdits)), cropMap: JSON.parse(JSON.stringify(cropMap)) });

  const undo = () => {
    setHistory((h) => {
      if (!h.past.length) return h;
      const prev = h.past[h.past.length - 1];
      const cur = { pageEdits, cropMap };
      setPageEdits(prev.pageEdits);
      setCropMap(prev.cropMap);
      setSelectedId(null);
      return { past: h.past.slice(0, -1), future: [...h.future, cur] };
    });
  };
  const redo = () => {
    setHistory((h) => {
      if (!h.future.length) return h;
      const next = h.future[h.future.length - 1];
      const cur = { pageEdits, cropMap };
      setPageEdits(next.pageEdits);
      setCropMap(next.cropMap);
      setSelectedId(null);
      return { past: [...h.past, cur], future: h.future.slice(0, -1) };
    });
  };

  // ----- Object operations -----
  const currentObjects = pageEdits[currentPage] || [];
  const setCurrentObjects = (updater) => {
    pushHistory(captureSnapshot());
    setPageEdits((prev) => {
      const cur = prev[currentPage] || [];
      const next = typeof updater === 'function' ? updater(cur) : updater;
      return { ...prev, [currentPage]: next };
    });
  };

  const onAddObject = (obj) => {
    pushHistory(captureSnapshot());
    setPageEdits((prev) => ({
      ...prev,
      [currentPage]: [...(prev[currentPage] || []), obj],
    }));
  };

  const onUpdateObject = (id, patch) => {
    pushHistory(captureSnapshot());
    setPageEdits((prev) => ({
      ...prev,
      [currentPage]: (prev[currentPage] || []).map((o) => o.id === id ? { ...o, ...patch } : o),
    }));
  };

  const onDeleteObject = (id) => {
    pushHistory(captureSnapshot());
    setPageEdits((prev) => ({
      ...prev,
      [currentPage]: (prev[currentPage] || []).filter((o) => o.id !== id),
    }));
    setSelectedId(null);
  };

  const onDuplicateObject = (id) => {
    const o = currentObjects.find(x => x.id === id);
    if (!o) return;
    const clone = { ...o, id: window.PDFEdUtils.newId(), x: o.x + 14, y: o.y + 14 };
    onAddObject(clone);
    setSelectedId(clone.id);
  };

  const cropRect = cropMap[currentPage] || null;
  const setCropRect = (rect) => {
    pushHistory(captureSnapshot());
    setCropMap((prev) => ({ ...prev, [currentPage]: rect }));
  };

  const selectedObj = currentObjects.find(o => o.id === selectedId) || null;

  // ----- Image upload (toolbar tool) -----
  useEffect(() => {
    const handler = (e) => {
      pendingImagePos.current = e.detail;
      imageInputRef.current?.click();
    };
    window.addEventListener('pdfed:requestImage', handler);
    return () => window.removeEventListener('pdfed:requestImage', handler);
  }, []);

  const onImageInput = async (e) => {
    const file = e.target.files?.[0];
    if (!file) { setTool('select'); return; }
    const url = await window.PDFEdUtils.fileToDataURL(file);
    const img = await window.PDFEdUtils.loadHTMLImage(url);
    const maxW = 280;
    const ratio = img.naturalWidth / img.naturalHeight || 1;
    const w = Math.min(maxW, img.naturalWidth);
    const h = w / ratio;
    const pos = pendingImagePos.current || { x: 80, y: 80 };
    pendingImagePos.current = null;
    const obj = window.PDFEdUtils.defaultObject('image', pos.x, pos.y);
    obj.w = w; obj.h = h; obj.src = url; obj.name = file.name;
    onAddObject(obj);
    setSelectedId(obj.id);
    setTool('select');
    e.target.value = '';
  };

  // ----- Keyboard shortcuts for tools + undo/redo -----
  useEffect(() => {
    const onKey = (e) => {
      if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) { undo(); e.preventDefault(); return; }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) { redo(); e.preventDefault(); return; }
      const t = TOOLS.find(t => t.shortcut.toLowerCase() === e.key.toLowerCase());
      if (t) { setTool(t.id); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [pageEdits, cropMap]);

  // ----- Export -----
  const onExport = async () => {
    if (!originalBytes) return;
    setLoading('Generazione PDF...');
    try {
      // Pass a fresh copy: pdf-lib .load() can transfer the buffer
      const fresh = originalBytes.slice(0);
      const pdfBytes = await exportEditedPdf({
        originalBytes: fresh,
        pageEdits, pageDimsMap: pageDims, cropMap,
      });
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const baseName = (fileName || 'documento').replace(/\.pdf$/i, '');
      a.download = `${baseName}-modificato.pdf`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast('PDF esportato', 'success');
    } catch (err) {
      console.error(err);
      showToast('Errore durante l\'esportazione', 'error');
    } finally {
      setLoading(null);
    }
  };

  const onPrint = async () => {
    if (!originalBytes) return;
    setLoading('Preparazione stampa...');
    try {
      const fresh = originalBytes.slice(0);
      const pdfBytes = await exportEditedPdf({
        originalBytes: fresh,
        pageEdits, pageDimsMap: pageDims, cropMap,
      });
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, '_blank');
      if (w) setTimeout(() => { try { w.print(); } catch (e) {} }, 800);
    } catch (err) {
      console.error(err);
      showToast('Errore durante la stampa', 'error');
    } finally {
      setLoading(null);
    }
  };

  // ----- Drop file -----
  const [dragOver, setDragOver] = useState(false);
  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') loadFile(file);
  };

  const updatePageDims = (dims) => setPageDims((prev) => ({ ...prev, [currentPage]: dims }));

  const totalEdits = Object.values(pageEdits).reduce((a, b) => a + (b?.length || 0), 0)
    + Object.values(cropMap).filter(Boolean).length;

  return (
    <div className="app">
      {/* Top bar */}
      <div className="topbar">
        <div className="logo">
          <div className="logo-mark">PDF</div>
          <span>Editor PDF</span>
        </div>
        {fileName && (
          <div className="file-name">
            <Icon.Logo />
            <span className="truncate">{fileName}</span>
            <span style={{ color: 'var(--ink-3)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
              · {totalEdits} {totalEdits === 1 ? 'modifica' : 'modifiche'}
            </span>
          </div>
        )}
        <div className="spacer" />
        <div className="actions">
          <button className="icon-btn" onClick={undo} disabled={!history.past.length} title="Annulla (Ctrl+Z)"><Icon.Undo /></button>
          <button className="icon-btn" onClick={redo} disabled={!history.future.length} title="Ripristina (Ctrl+Shift+Z)"><Icon.Redo /></button>
          <div style={{ width: 1, height: 20, background: 'var(--line)', margin: '0 6px' }} />
          <button className="btn" onClick={() => fileInputRef.current?.click()}>
            <Icon.Upload />
            {pdfDoc ? 'Apri altro' : 'Apri PDF'}
          </button>
          <button className="btn" onClick={onPrint} disabled={!pdfDoc}>
            <Icon.Print />
            Stampa
          </button>
          <button className="btn btn-accent" onClick={onExport} disabled={!pdfDoc}>
            <Icon.Download />
            Scarica PDF
          </button>
        </div>
        <input ref={fileInputRef} type="file" accept="application/pdf" className="hidden-input" onChange={(e) => loadFile(e.target.files?.[0])} />
        <input ref={imageInputRef} type="file" accept="image/*" className="hidden-input" onChange={onImageInput} />
      </div>

      {/* Left toolbar */}
      <div className="toolbar">
        {TOOLS.map((t, i) => (
          <React.Fragment key={t.id}>
            {i === 1 && <div className="tool-divider" />}
            <button
              className={`tool ${tool === t.id ? 'active' : ''}`}
              onClick={() => {
                setTool(t.id);
                if (t.id === 'image' && pdfDoc) {
                  pendingImagePos.current = null;
                  imageInputRef.current?.click();
                }
              }}
              disabled={!pdfDoc}
            >
              {t.icon()}
              <span className="tool-tip">{t.label}<kbd>{t.shortcut}</kbd></span>
            </button>
          </React.Fragment>
        ))}
      </div>

      {/* Canvas */}
      <div
        className={`canvas-area ${dragOver && !pdfDoc ? 'dragover-area' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
      >
        {!pdfDoc ? (
          <div className={`canvas-empty ${dragOver ? 'dragover' : ''}`}>
            <div className="drop-zone">
              <div className="upload-icon"><Icon.Upload /></div>
              <h2>Carica un PDF per iniziare</h2>
              <p>Trascina un file qui oppure clicca per selezionarlo dal computer.</p>
              <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
                <Icon.Upload />
                Seleziona PDF
              </button>
              <div className="formats">PDF · max 100MB · privato sul tuo dispositivo</div>
            </div>
          </div>
        ) : (
          <CanvasView
            pdfDoc={pdfDoc}
            currentPage={currentPage}
            zoom={zoom}
            pageObjects={currentObjects}
            setPageObjects={(updater) => setCurrentObjects(updater)}
            selectedId={selectedId}
            setSelectedId={setSelectedId}
            tool={tool}
            setTool={setTool}
            onAddObject={onAddObject}
            pageDims={pageDims[currentPage] || {}}
            setPageDims={updatePageDims}
            cropRect={cropRect}
            setCropRect={setCropRect}
          />
        )}
      </div>

      {/* Right panel */}
      <PropertiesPanel
        fileName={fileName}
        pdfMeta={pdfDoc}
        currentPage={currentPage}
        totalPages={totalPages}
        obj={selectedObj}
        onUpdate={(patch) => onUpdateObject(selectedId, patch)}
        onDelete={() => onDeleteObject(selectedId)}
        onDuplicate={() => onDuplicateObject(selectedId)}
        cropRect={cropRect}
        setCropRect={setCropRect}
        pageDims={pageDims[currentPage] || {}}
      />

      {/* Pages strip */}
      <div className="pages-strip">
        {pdfDoc && Array.from({ length: totalPages }).map((_, i) => (
          <div
            key={i}
            className={`page-thumb ${currentPage === i + 1 ? 'active' : ''}`}
            onClick={() => { setCurrentPage(i + 1); setSelectedId(null); }}
            title={`Pagina ${i + 1}`}
          >
            {thumbs[i + 1] && <img src={thumbs[i + 1]} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />}
          </div>
        ))}
        {pdfDoc && (
          <div className="zoom-control">
            <button onClick={() => setZoom(z => Math.max(0.4, +(z - 0.1).toFixed(2)))}><Icon.Minus /></button>
            <div className="zoom-val">{Math.round(zoom * 100)}%</div>
            <button onClick={() => setZoom(z => Math.min(3, +(z + 0.1).toFixed(2)))}><Icon.Plus /></button>
          </div>
        )}
      </div>

      {loading && (
        <div className="loading">
          <div className="box">
            <div className="spinner" />
            <div>{loading}</div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast-wrap">
          <div className={`toast ${toast.type}`}>
            {toast.type === 'success' && <Icon.Check />}
            {toast.type === 'error' && <Icon.X />}
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}

window.App = App;
})();
