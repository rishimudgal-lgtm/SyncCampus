import { useState } from 'react'
import { ChevronDown, Link2, Plus, SlidersHorizontal, Sparkles, Trash2, Type } from 'lucide-react'
import { useWorkspaceStore } from '../store/useWorkspaceStore'
import { useProjectStore } from '../store/useProjectStore'
import { isHex, nodeColors, palette, shapes } from '../lib/canvasStyle'
import type { ConnectorType, LineStyle, ShapeType } from '../types/workspace'

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <div className="inspector-color-field"><label>{label}<span className="color-value"><input type="color" value={value} onChange={e => onChange(e.target.value)} aria-label={label} /><code>{value.toUpperCase()}</code></span></label>
    <div className="inspector-palette">{palette.map(color => <button key={color} title={color} aria-label={label + ' ' + color} aria-pressed={value.toLowerCase() === color} style={{ backgroundColor: color }} onClick={() => onChange(color)} />)}</div></div>
}
function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return <label className="inspector-field">{label}<select value={value} onChange={e => onChange(e.target.value)}>{options.map(option => <option key={option} value={option}>{option[0].toUpperCase() + option.slice(1)}</option>)}</select></label>
}
export function InspectorPanel() {
  const [tab, setTab] = useState<'design' | 'comments'>('design')
  const [draft, setDraft] = useState('')
  const state = useWorkspaceStore()
  const mode = useProjectStore(s => s.accessMode)
  const readOnly = mode === 'view'
  const { inspectorOpen, selectedId, canvasItems, connections, documentBlocks, comments, updateCanvasItem, updateConnection, updateDocumentBlock } = state
  if (!inspectorOpen) return <button className="show-inspector" onClick={state.toggleInspector} title="Show inspector"><SlidersHorizontal size={15} /></button>
  const item = canvasItems.find(x => x.id === selectedId)
  const connection = connections.find(x => x.id === selectedId)
  const block = documentBlocks.find(x => x.id === selectedId)
  const colors = item ? nodeColors(item, state.theme) : null
  const name = item?.title || (connection ? 'Connector' : block ? 'Document ' + block.type : 'Nothing selected')
  const section = (name: string) => <div className="section-title"><span>{name}</span><ChevronDown size={13} /></div>
  const remove = () => { if (window.confirm('Delete the selected object?')) state.deleteSelection() }
  return <aside className="inspector-panel">
    <div className="inspector-heading"><div><span className="eyebrow">INSPECTOR</span><h2>Details</h2></div><button className="icon-button" onClick={state.toggleInspector} title="Hide inspector"><SlidersHorizontal size={15} /></button></div>
    <div className="selection-summary"><span className="selection-type-icon type-doc">{connection ? <Link2 size={15} /> : item ? <Sparkles size={15} /> : <Type size={15} />}</span>
      <div className="selection-meta"><b>{name}</b><span>{readOnly ? 'View only' : connection ? 'Canvas connector' : item ? 'Canvas object' : block ? 'Document block' : 'Workspace'}</span></div></div>
    <div className="inspector-tabs" role="tablist"><button role="tab" aria-selected={tab === 'design'} className={'inspector-tab ' + (tab === 'design' ? 'active' : '')} onClick={() => setTab('design')}>Properties</button>
      {!connection && <button role="tab" aria-selected={tab === 'comments'} className={'inspector-tab ' + (tab === 'comments' ? 'active' : '')} onClick={() => setTab('comments')}>Comments</button>}</div>
    {tab === 'comments' && !connection ? <div className="comments-view">
      {selectedId && (item || block) ? <>{comments.filter(c => c.targetId === selectedId).map(c => <div className="comment-item" key={c.id}><div><b>Comment</b><p>{c.text}</p></div></div>)}
        {!readOnly && <form onSubmit={e => { e.preventDefault(); if (draft.trim()) { state.addComment(selectedId, draft); setDraft('') } }}>
          <textarea className="property-input property-textarea" aria-label="Comment" value={draft} onChange={e => setDraft(e.target.value)} />
          <button className="new-comment" disabled={!draft.trim()}><Plus size={14} /> Add comment</button></form>}</> : <p className="empty-selection">Select an object to view comments.</p>}
    </div> : <div className="inspector-scroll">
      {item && colors ? <>
        <section className="property-section">{section('CONTENT')}
          <label className="inspector-field">Name<input value={item.title} readOnly={readOnly} onChange={e => updateCanvasItem(item.id, { title: e.target.value })} /></label>
          <label className="inspector-field">Description<textarea value={item.description} readOnly={readOnly} onChange={e => updateCanvasItem(item.id, { description: e.target.value })} /></label>
        </section>
        <section className="property-section">{section('GEOMETRY')}
          <fieldset disabled={readOnly}>
            <SelectField label="Shape" value={item.shape ?? (item.kind === 'shape' ? 'rectangle' : 'card')} options={item.kind === 'shape' ? shapes : ['card', ...shapes]}
              onChange={value => updateCanvasItem(item.id, { shape: value === 'card' ? undefined : value as ShapeType })} />
            <div className="property-grid">{(['x', 'y', 'width', 'height'] as const).map(field => <label key={field}><span>{field[0].toUpperCase()}</span>
              <input type="number" aria-label={field} value={Math.round(item[field])} onChange={e => { const value = Number(e.target.value); if (Number.isFinite(value)) updateCanvasItem(item.id, { [field]: field === 'width' || field === 'height' ? Math.max(24, value) : value }) }} /></label>)}</div>
          </fieldset>
        </section>
        <section className="property-section">{section('APPEARANCE')}
          <fieldset disabled={readOnly}>
            <ColorField label="Fill color" value={colors.fill} onChange={fillColor => updateCanvasItem(item.id, { fillColor })} />
            <ColorField label="Outline color" value={colors.stroke} onChange={strokeColor => updateCanvasItem(item.id, { strokeColor })} />
            <SelectField label="Outline style" value={item.lineStyle ?? 'solid'} options={['solid','dashed','dotted']} onChange={v => updateCanvasItem(item.id, { lineStyle: v as LineStyle })} />
            <label className="inspector-field">Outline width · {item.strokeWidth ?? 2}px<input type="range" min="1" max="8" step="0.5" value={item.strokeWidth ?? 2} onChange={e => updateCanvasItem(item.id, { strokeWidth: Number(e.target.value) })} /></label>
            <label className="inspector-field">Opacity · {Math.round((item.opacity ?? 1) * 100)}%<input type="range" min="10" max="100" value={Math.round((item.opacity ?? 1) * 100)} onChange={e => updateCanvasItem(item.id, { opacity: Number(e.target.value) / 100 })} /></label>
            <button className="project-action" onClick={() => updateCanvasItem(item.id, { fillColor: undefined, strokeColor: undefined })}>Reset colors</button>
          </fieldset>
        </section>
      </> : connection ? <section className="property-section">{section('CONNECTOR')}
        <fieldset disabled={readOnly}>
          <SelectField label="Route" value={connection.type ?? 'curved'} options={['straight','elbow','curved']} onChange={v => updateConnection(connection.id, { type: v as ConnectorType })} />
          <ColorField label="Line color" value={isHex(connection.color) ? connection.color! : state.theme === 'light' ? '#475569' : '#a5b4fc'} onChange={color => updateConnection(connection.id, { color })} />
          <SelectField label="Line style" value={connection.lineStyle ?? 'solid'} options={['solid','dashed','dotted']} onChange={v => updateConnection(connection.id, { lineStyle: v as LineStyle })} />
          <label className="inspector-field">Width · {connection.width ?? 2.5}px<input type="range" min="1" max="8" step=".5" value={connection.width ?? 2.5} onChange={e => updateConnection(connection.id, { width: Number(e.target.value) })} /></label>
          <label className="inspector-check"><input type="checkbox" checked={connection.arrow !== false} onChange={e => updateConnection(connection.id, { arrow: e.target.checked })} /> Arrowhead</label>
        </fieldset>
      </section> : block ? <section className="property-section">{section('CONTENT')}<label className="inspector-field">Text<textarea rows={8} value={block.text} readOnly={readOnly} onChange={e => updateDocumentBlock(block.id, e.target.value)} /></label></section>
        : <p className="empty-selection">Select a shape, connector or document block to edit its properties.</p>}
      {item?.kind === 'frame' && <button className="project-action" onClick={() => state.startPresentation()}>Present frames</button>}
      {item?.sourceBlockId && <button className="project-action" onClick={() => { state.setMode('split'); state.select(item.sourceBlockId!); setTimeout(() => document.getElementById('doc-' + item.sourceBlockId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0) }}>Open linked note</button>}
      {!readOnly && (item || connection || block) && <button className="project-danger delete-selection" onClick={remove}><Trash2 size={14} /> Delete selection</button>}
      {mode === 'owner' && <section className="collab-section"><button className="share-selection" onClick={() => state.setModal('share')}>Share project</button></section>}
    </div>}
  </aside>
}

