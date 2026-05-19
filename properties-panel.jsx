// ===================================================================
// Right panel: properties of the selected object + page settings
// ===================================================================
(function() {
const PRESET_COLORS = [
  '#1a1a1a', '#ffffff', '#dc2626', '#ea580c',
  '#ca8a04', '#16a34a', '#0891b2', '#2563eb',
  '#7c3aed', '#c026d3', '#db2777', '#64748b',
  '#a78bfa', '#f59e0b', '#10b981', '#f43f5e',
];

const FONTS = ['Helvetica', 'Times-Roman', 'Courier'];

function PropertiesPanel({
  fileName, pdfMeta, currentPage, totalPages,
  obj, onUpdate, onDelete, onDuplicate,
  cropRect, setCropRect,
  pageDims,
}) {
  return (
    <div className="right-panel">
      <div className="doc-summary">
        <div className="label">Documento</div>
        <div className="filename" title={fileName || ''}>{fileName || 'Nessun PDF caricato'}</div>
        <div className="meta">
          {pdfMeta ? `${totalPages} pagine · pagina ${currentPage}` : 'Carica un file per iniziare'}
          {pageDims?.ptW ? ` · ${Math.round(pageDims.ptW)}×${Math.round(pageDims.ptH)} pt` : ''}
        </div>
      </div>

      <div className="scroll">
        {!obj && !cropRect && <EmptyProps />}

        {cropRect && !obj && (
          <CropProps cropRect={cropRect} setCropRect={setCropRect} pageDims={pageDims} />
        )}

        {obj && (
          <>
            <div className="panel-section">
              <h3>Posizione e dimensione</h3>
              <div className="row">
                <div className="field"><label>X</label><input className="input num" type="number" value={Math.round(obj.x)} onChange={(e) => onUpdate({ x: +e.target.value })} /></div>
                <div className="field"><label>Y</label><input className="input num" type="number" value={Math.round(obj.y)} onChange={(e) => onUpdate({ y: +e.target.value })} /></div>
              </div>
              <div className="row">
                <div className="field"><label>L</label><input className="input num" type="number" value={Math.round(obj.w)} onChange={(e) => onUpdate({ w: Math.max(4, +e.target.value) })} /></div>
                <div className="field"><label>A</label><input className="input num" type="number" value={Math.round(obj.h)} onChange={(e) => onUpdate({ h: Math.max(4, +e.target.value) })} /></div>
              </div>
              <div className="field">
                <label>Rotazione</label>
                <input className="input num" type="number" value={Math.round(obj.rotation || 0)} onChange={(e) => onUpdate({ rotation: +e.target.value })} />
              </div>
              <div className="field">
                <label>Opacità</label>
                <input type="range" min="0" max="1" step="0.01" value={obj.opacity ?? 1} onChange={(e) => onUpdate({ opacity: +e.target.value })} style={{ flex: 1 }} />
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--ink-3)', minWidth: 32, textAlign: 'right' }}>{Math.round((obj.opacity ?? 1) * 100)}%</span>
              </div>
            </div>

            {obj.type === 'text' && <TextProps obj={obj} onUpdate={onUpdate} />}
            {obj.type === 'rect' && <RectProps obj={obj} onUpdate={onUpdate} />}
            {obj.type === 'erase' && <EraseProps obj={obj} onUpdate={onUpdate} />}
            {obj.type === 'image' && <ImageProps obj={obj} onUpdate={onUpdate} />}

            <div className="panel-section">
              <h3>Azioni</h3>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <button className="btn" style={{ flex: 1 }} onClick={onDuplicate}>Duplica</button>
              </div>
              <button className="delete-btn" onClick={onDelete}>
                <Icon.Trash />
                Elimina elemento
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function EmptyProps() {
  return (
    <div className="empty-prop">
      <div className="ic"><Icon.Cursor /></div>
      <p>Nessun elemento selezionato</p>
      <div className="hint">Seleziona uno strumento o clicca un elemento per modificarlo</div>
    </div>
  );
}

function ColorBlock({ value, onChange, label = 'Colore' }) {
  return (
    <div className="panel-section" style={{ paddingTop: 14, paddingBottom: 14 }}>
      <h3>{label}</h3>
      <div className="color-swatch-row">
        {PRESET_COLORS.map(c => (
          <div
            key={c}
            className={`color-swatch ${value === c ? 'active' : ''}`}
            style={{ background: c }}
            onClick={() => onChange(c)}
          />
        ))}
      </div>
      <div className="color-input">
        <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} />
        <input className="input" style={{ flex: 1 }} value={value || ''} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}

function TextProps({ obj, onUpdate }) {
  return (
    <>
      <div className="panel-section">
        <h3>Testo</h3>
        <textarea
          className="textarea"
          value={obj.text}
          onChange={(e) => onUpdate({ text: e.target.value })}
          placeholder="Inserisci il testo..."
        />
        <div className="row" style={{ marginTop: 10 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Carattere</label>
            <select className="select" value={obj.fontFamily} onChange={(e) => onUpdate({ fontFamily: e.target.value })}>
              {FONTS.map(f => <option key={f} value={f}>{f}</option>)}
            </select>
          </div>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <div className="field" style={{ marginBottom: 0 }}>
            <label>Corpo</label>
            <input className="input num" type="number" min="6" max="200" value={obj.fontSize} onChange={(e) => onUpdate({ fontSize: +e.target.value })} />
          </div>
        </div>
        <div className="row" style={{ marginTop: 8, gap: 4 }}>
          <button className="btn" style={{ flex: 1, fontWeight: obj.bold ? 700 : 400, background: obj.bold ? 'var(--accent-soft)' : '' }} onClick={() => onUpdate({ bold: !obj.bold })}>B</button>
          <button className="btn" style={{ flex: 1, fontStyle: 'italic', background: obj.italic ? 'var(--accent-soft)' : '' }} onClick={() => onUpdate({ italic: !obj.italic })}>I</button>
        </div>
        <div className="row" style={{ marginTop: 8, gap: 4 }}>
          {[['left', Icon.AlignLeft], ['center', Icon.AlignCenter], ['right', Icon.AlignRight]].map(([a, I]) => (
            <button key={a} className="btn" style={{ flex: 1, padding: 0, background: obj.align === a ? 'var(--accent-soft)' : '' }} onClick={() => onUpdate({ align: a })}>
              <I />
            </button>
          ))}
        </div>
      </div>
      <ColorBlock value={obj.color} onChange={(c) => onUpdate({ color: c })} label="Colore testo" />
    </>
  );
}

function RectProps({ obj, onUpdate }) {
  return (
    <>
      <ColorBlock value={obj.fill} onChange={(c) => onUpdate({ fill: c })} label="Riempimento" />
      <div className="panel-section">
        <h3>Bordo</h3>
        <div className="field">
          <label>Spessore</label>
          <input className="input num" type="number" min="0" max="20" value={obj.strokeWidth || 0} onChange={(e) => onUpdate({ strokeWidth: +e.target.value, stroke: +e.target.value > 0 && (!obj.stroke || obj.stroke === 'none') ? '#1a1a1a' : obj.stroke })} />
        </div>
        {(obj.strokeWidth || 0) > 0 && (
          <div className="color-input">
            <input type="color" value={obj.stroke && obj.stroke !== 'none' ? obj.stroke : '#000000'} onChange={(e) => onUpdate({ stroke: e.target.value })} />
            <input className="input" style={{ flex: 1 }} value={obj.stroke || ''} onChange={(e) => onUpdate({ stroke: e.target.value })} />
          </div>
        )}
      </div>
    </>
  );
}

function EraseProps({ obj, onUpdate }) {
  return (
    <>
      <div className="panel-section">
        <h3>Cancellazione</h3>
        <p style={{ margin: 0, color: 'var(--ink-3)', fontSize: 12, lineHeight: 1.5 }}>
          Quest'area copre il contenuto sottostante con un colore pieno. Utile per nascondere testo o elementi indesiderati.
        </p>
      </div>
      <ColorBlock value={obj.fill || '#ffffff'} onChange={(c) => onUpdate({ fill: c })} label="Colore copertura" />
    </>
  );
}

function ImageProps({ obj, onUpdate }) {
  const onPick = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await window.PDFEdUtils.fileToDataURL(file);
    onUpdate({ src: url, name: file.name });
  };
  return (
    <div className="panel-section">
      <h3>Immagine</h3>
      {obj.src ? (
        <>
          <div style={{ marginBottom: 10, padding: 8, border: '1px solid var(--line)', borderRadius: 8, display: 'flex', alignItems: 'center', gap: 10 }}>
            <img src={obj.src} alt="" style={{ width: 40, height: 40, objectFit: 'cover', borderRadius: 6 }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{obj.name || 'immagine'}</div>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', fontFamily: 'var(--font-mono)' }}>{Math.round(obj.w)}×{Math.round(obj.h)} px</div>
            </div>
          </div>
        </>
      ) : (
        <p style={{ margin: '0 0 10px', color: 'var(--ink-3)', fontSize: 12 }}>Nessuna immagine caricata.</p>
      )}
      <label className="btn" style={{ width: '100%', justifyContent: 'center', cursor: 'pointer' }}>
        <Icon.Upload />
        {obj.src ? 'Sostituisci immagine' : 'Carica immagine'}
        <input type="file" accept="image/*" className="hidden-input" onChange={onPick} />
      </label>
    </div>
  );
}

function CropProps({ cropRect, setCropRect, pageDims }) {
  return (
    <>
      <div className="panel-section">
        <h3>Area di ritaglio</h3>
        <p style={{ margin: '0 0 12px', color: 'var(--ink-3)', fontSize: 12, lineHeight: 1.5 }}>
          Solo la parte selezionata sarà visibile nel PDF esportato. La pagina manterrà comunque la massima qualità di stampa.
        </p>
        <div className="row">
          <div className="field"><label>X</label><input className="input num" type="number" value={Math.round(cropRect.x)} onChange={(e) => setCropRect({ ...cropRect, x: +e.target.value })} /></div>
          <div className="field"><label>Y</label><input className="input num" type="number" value={Math.round(cropRect.y)} onChange={(e) => setCropRect({ ...cropRect, y: +e.target.value })} /></div>
        </div>
        <div className="row">
          <div className="field"><label>L</label><input className="input num" type="number" value={Math.round(cropRect.w)} onChange={(e) => setCropRect({ ...cropRect, w: +e.target.value })} /></div>
          <div className="field"><label>A</label><input className="input num" type="number" value={Math.round(cropRect.h)} onChange={(e) => setCropRect({ ...cropRect, h: +e.target.value })} /></div>
        </div>
        <button className="delete-btn" style={{ marginTop: 10 }} onClick={() => setCropRect(null)}>
          <Icon.X />
          Rimuovi ritaglio
        </button>
      </div>
    </>
  );
}

window.PropertiesPanel = PropertiesPanel;
})();
