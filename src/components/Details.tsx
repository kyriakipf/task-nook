import { useEffect, useRef, useState } from 'react'
import { useW } from '../lib/ctx'
import { waitingPatch } from '../lib/data'
import type { Selected } from '../lib/workspace'
import { STATUSES } from '../lib/types'
import type { Sel } from '../lib/types'
import { SubRow } from './Rows'
import { Ic } from './ui'

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

function useSaveIndicator() {
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const timer = useRef<number | undefined>(undefined)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      window.clearTimeout(timer.current)
    }
  }, [])
  const begin = () => {
    window.clearTimeout(timer.current)
    setState('saving')
  }
  const finish = (error: string | null) => {
    if (!alive.current) return
    if (error) {
      setState('idle')
      return
    }
    setState('saved')
    timer.current = window.setTimeout(() => setState('idle'), 1800)
  }
  return { state, begin, finish }
}

function Body({ s }: { s: Selected }) {
  const w = useW()
  const item = s.item
  const ref: Sel = { type: s.type, id: item.id }
  const [title, setTitle] = useState(item.title)
  const [waiting, setWaiting] = useState(item.waiting_on)
  const [notes, setNotes] = useState(item.notes)
  const save = useSaveIndicator()

  const typed = (patch: Parameters<typeof w.updateItem>[1]) => {
    save.begin()
    const err = w.updateItem(ref, patch, { delay: 500, done: save.finish })
    if (err) save.finish(err)
  }

  const commitTitle = () => {
    const v = title.trim()
    if (!v) {
      w.toast('The title can’t be empty', 'warn')
      setTitle(item.title)
      return
    }
    if (v !== item.title) typed({ title: v })
  }

  const onWaiting = (value: string) => {
    setWaiting(value)
    const patch = waitingPatch(item, value)
    if (patch.status && patch.status !== item.status) {
      w.toast(patch.status === 'blocked' ? 'Status set to Blocked' : 'Status set back to To do')
    }
    typed(patch)
  }

  const moveProject = (projectId: string) => {
    const patch: Parameters<typeof w.updateItem>[1] = { project_id: projectId, domain_id: null }
    let extra = ''
    if (s.type === 'task' && s.item.assignee_id && !w.memberIds(projectId).includes(s.item.assignee_id)) {
      patch.assignee_id = w.me
      extra = ' · assigned to you'
    }
    if (!w.updateItem(ref, patch)) w.toast(`Moved to ${w.proj(projectId)?.name}${extra}`)
  }
  const moveDomain = (domainId: string) => {
    if (!w.updateItem(ref, { project_id: s.type === 'task' ? s.project.id : undefined, domain_id: domainId || null })) {
      w.toast(domainId ? `Moved to ${w.dom(domainId)?.name}` : 'Domain removed')
    }
  }

  const subs = s.type === 'task' ? w.subsOf(item.id) : []

  return (
    <>
      <div className="dhead">
        <span>
          <span className="kind">{s.type === 'task' ? 'Task' : 'Subtask'}</span>
          <span className={`saveind${save.state !== 'idle' ? ' on' : ''}${save.state === 'saved' ? ' ok' : ''}`} aria-live="polite">
            {save.state === 'saving' && 'Saving…'}
            {save.state === 'saved' && (
              <>
                <Ic n="check" />
                Saved
              </>
            )}
          </span>
        </span>
        <button type="button" className="iconbtn" aria-label="Close details" onClick={w.closeDetails}>
          <Ic n="x" s={16} />
        </button>
      </div>
      <div className="dbody">
        <input
          className="dtitle"
          aria-label="Title"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        {s.type === 'sub' && (
          <div className="parentlink">
            in{' '}
            <button type="button" onClick={() => w.openItem({ type: 'task', id: s.parent.id })}>
              {s.parent.title}
            </button>
          </div>
        )}
        <div className="pills" role="group" aria-label="Status">
          {STATUSES.map(([k, label]) => (
            <button key={k} type="button" className={`pill b-${k}`} aria-pressed={item.status === k} onClick={() => w.setStatus(ref, k)}>
              {label}
            </button>
          ))}
        </div>
        {s.type === 'task' && (
          <div className="two">
            <label className="field">
              <span>Project</span>
              <select value={s.project.id} onChange={(e) => moveProject(e.target.value)}>
                {w.data.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Domain</span>
              <select value={s.domain?.id ?? ''} onChange={(e) => moveDomain(e.target.value)}>
                <option value="">No domain</option>
                {w.data.domains.filter((d) => d.project_id === s.project.id).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        {s.type === 'task' && (
          <label className="field">
            <span>Assignee</span>
            <select
              value={s.item.assignee_id ?? ''}
              onChange={(e) => {
                const v = e.target.value || null
                if (!w.updateItem(ref, { assignee_id: v })) w.toast(v ? `Assigned to ${w.person(v)?.name}` : 'Unassigned')
              }}
            >
              <option value="">Unassigned</option>
              {w.memberIds(s.project.id).map((id) => (
                <option key={id} value={id}>{w.person(id)?.name}{id === w.me ? ' (you)' : ''}</option>
              ))}
            </select>
          </label>
        )}
        <label className="field">
          <span>Blocked by / Waiting on</span>
          <input value={waiting} maxLength={200} placeholder="Nothing" onChange={(e) => onWaiting(e.target.value)} />
        </label>
        <label className="field">
          <span>Notes</span>
          <textarea
            value={notes}
            placeholder="Add notes…"
            onChange={(e) => {
              setNotes(e.target.value)
              typed({ notes: e.target.value })
            }}
          />
        </label>
        {s.type === 'task' && (
          <>
            <div className="dsec">
              <span>
                Subtasks{subs.length ? ` · ${subs.filter((x) => x.status === 'done').length}/${subs.length}` : ''}
              </span>
              <button type="button" onClick={() => w.openModal({ kind: 'sub', taskId: item.id })}>
                <Ic n="plus" s={12} />
                Add subtask
              </button>
            </div>
            {subs.length ? (
              subs.map((x) => <SubRow key={x.id} s={x} />)
            ) : (
              <div style={{ color: 'var(--faint)', fontSize: 12, padding: '2px 0' }}>No subtasks</div>
            )}
          </>
        )}
      </div>
      <div className="dfoot">
        <span>
          Created {fmt(item.created_at)} · Updated {fmt(item.updated_at)}
        </span>
        <button type="button" className="del" onClick={() => w.confirmDelete(s.type === 'task' ? 't' : 's', item.id)}>
          <Ic n="trash" s={13} />
          Delete
        </button>
      </div>
    </>
  )
}

export function Details() {
  const w = useW()
  // Keep showing the last item while the panel slides closed.
  const last = useRef<Selected | null>(null)
  if (w.selected) last.current = w.selected
  const s = w.selected ?? last.current
  return (
    <aside className={`details${w.selected ? ' open' : ''}`} aria-label="Details">
      <div className="dinner">{s && <Body key={s.item.id} s={s} />}</div>
    </aside>
  )
}
