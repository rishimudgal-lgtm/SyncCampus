import { useEffect, useState } from 'react'
import { Copy, FolderOpen, Pencil, Plus, RefreshCw, Trash2, Upload, X } from 'lucide-react'
import { useProjectStore } from '../store/useProjectStore'
import { createProject, deleteProject, duplicateProject, importProjects, openProject, renameProject, runProjectAction, retryInitialization } from '../lib/projectSync'
import { projectApi } from '../lib/projectApi'
import { templateOptions } from '../data/templates'
import type { ProjectTemplate } from '../types/project'

export function ProjectsDashboard() {
  const { projects, activeId, dashboardOpen, createOpen, busy, error, phase, recovery, setDashboard } = useProjectStore()
  const [title, setTitle] = useState('')
  const [template, setTemplate] = useState<ProjectTemplate>('blank')
  const [renaming, setRenaming] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const refresh = async () => {
    setRefreshing(true)
    try { useProjectStore.setState({ projects: await projectApi.list() }) }
    finally { setRefreshing(false) }
  }
  useEffect(() => {
    if (dashboardOpen && phase !== 'loading' && phase !== 'error') void runProjectAction(refresh)
    // Refresh only when the dashboard opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dashboardOpen])
  useEffect(() => {
    if (!dashboardOpen) { setTitle(''); setRenaming(null); setDeleting(null); setTemplate('blank') }
  }, [dashboardOpen])
  if (!dashboardOpen) return null
  const run = (action: () => Promise<void>) => { void runProjectAction(action) }
  return <div className="modal-scrim projects-scrim" onMouseDown={event => { if (event.target === event.currentTarget && activeId && !busy) setDashboard(false) }}>
    <section className="modal-card projects-dialog" role="dialog" aria-modal="true" aria-labelledby="projects-title">
      <div className="modal-heading"><div><span className="eyebrow">WORKSPACE LIBRARY</span><h2 id="projects-title">Projects</h2></div>
        {activeId && <button className="icon-button" aria-label="Close projects" disabled={busy} onClick={() => setDashboard(false)}><X size={17} /></button>}</div>
      {error && <p role="alert" className="project-error">{error}</p>}
      {phase === 'error' && !activeId && <button className="project-action" onClick={retryInitialization}><RefreshCw size={14} /> Retry connection</button>}
      {recovery && <button className="project-action" disabled={busy} onClick={() => run(() => createProject((recovery.title.slice(0, 190) + ' (recovered)'), 'blank', recovery))}>Save recovered edits as a new project</button>}
      <div className="project-toolbar"><button className="project-primary" disabled={busy} onClick={() => setDashboard(true, true)}><Plus size={16} /> New project</button>
        <button className="project-action" disabled={busy || refreshing} onClick={() => run(refresh)}><RefreshCw size={14} /> Refresh</button>
        <label className="project-action import-label"><Upload size={14} /> Import backup<input type="file" accept=".json,application/json" disabled={busy} onChange={event => {
          const file = event.target.files?.[0]; event.target.value = ''
          if (file) run(async () => { if (file.size > 20000000) throw new Error('Backup is too large.'); await importProjects(JSON.parse(await file.text())) })
        }} /></label></div>
      {createOpen && <form className="project-form" onSubmit={event => {
        event.preventDefault()
        if (title.trim()) run(() => createProject(title, template))
      }}>
        <label>Project name<input autoFocus required maxLength={200} value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Design sprint" /></label>
        <label>Start from<select value={template} onChange={event => setTemplate(event.target.value as ProjectTemplate)}>{templateOptions.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>
        <div className="project-row-actions"><button className="project-primary" disabled={busy || !title.trim()}>Create project</button>
          {projects.length > 0 && <button type="button" className="project-action" onClick={() => setDashboard(true)}>Cancel</button>}</div>
      </form>}
      <div className="project-list">
        {!projects.length && phase !== 'loading' && <p className="modal-description">No saved projects yet.</p>}
        {projects.map(project => <article className="project-row" key={project.id}>
          {renaming === project.id ? <form className="project-inline-form" onSubmit={event => { event.preventDefault(); if (name.trim()) run(async () => { await renameProject(project.id, name); setRenaming(null) }) }}>
            <input autoFocus aria-label="New project name" required maxLength={200} value={name} onChange={event => setName(event.target.value)} />
            <button className="project-primary" disabled={busy || !name.trim()}>Save</button>
            <button type="button" className="project-action" onClick={() => setRenaming(null)}>Cancel</button>
          </form> : deleting === project.id ? <div className="project-inline-form"><span>Delete this project permanently?</span>
            <button className="project-danger" disabled={busy} onClick={() => run(async () => { await deleteProject(project.id); setDeleting(null) })}>Delete</button>
            <button className="project-action" onClick={() => setDeleting(null)}>Cancel</button></div> : <>
            <button className="project-open" disabled={busy} onClick={() => run(() => openProject(project.id))}><FolderOpen size={17} /><span><b>{project.title}</b><small>{project.id === activeId ? 'Current project · ' : ''}Updated {new Date(project.updatedAt).toLocaleString()}</small></span></button>
            <div className="project-row-actions">
              <button className="icon-button" title={'Rename ' + project.title} aria-label={'Rename ' + project.title} disabled={busy} onClick={() => { setName(project.title); setRenaming(project.id); setDeleting(null) }}><Pencil size={15} /></button>
              <button className="icon-button" title={'Duplicate ' + project.title} aria-label={'Duplicate ' + project.title} disabled={busy} onClick={() => run(() => duplicateProject(project.id))}><Copy size={15} /></button>
              <button className="icon-button" title={'Delete ' + project.title} aria-label={'Delete ' + project.title} disabled={busy} onClick={() => { setDeleting(project.id); setRenaming(null) }}><Trash2 size={15} /></button>
            </div>
          </>}
        </article>)}
      </div>
    </section>
  </div>
}
