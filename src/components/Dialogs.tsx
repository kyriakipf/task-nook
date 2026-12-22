import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useW } from '../lib/ctx'
import { cycle } from '../lib/keys'
import { STATUSES } from '../lib/types'
import { Avatar } from './ui'
import type { Status } from '../lib/types'

function Modal(props: {
  title: string
  submit: string
  danger?: boolean
  text?: ReactNode
  children?: ReactNode
  onSubmit: () => Promise<string | null> | string | null
}) {
  const w = useW()
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (form.current?.contains(document.activeElement)) return
    const el = form.current?.querySelector<HTMLElement>('[autofocus],input,select,textarea,.btn.primary,.btn.danger')
    el?.focus()
  }, [])
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr('')
    const r = await props.onSubmit()
    setBusy(false)
    if (r) setErr(r)
    else w.closeModal()
  }
  return (
    <div
      className="ov"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) w.closeModal()
      }}
    >
      <form ref={form} className="modal" role="dialog" aria-modal="true" aria-label={props.title} noValidate onSubmit={submit}>
        <h3>{props.title}</h3>
        {props.text && <p className="mtext">{props.text}</p>}
        {props.children}
        <p className="err" role="alert">{err}</p>
        <div className="mact">
          <button type="button" className="btn ghost" onClick={w.closeModal}>Cancel</button>
          <button type="submit" className={`btn ${props.danger ? 'danger' : 'primary'}`} disabled={busy}>{props.submit}</button>
        </div>
      </form>
    </div>
  )
}

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="field">
    <span>{label}</span>
    {children}
  </label>
)

function ProjectDialog() {
  const w = useW()
  const [name, setName] = useState('')
  return (
    <Modal
      title="New project"
      submit="Add project"
      onSubmit={async () => {
        const n = name.trim()
        if (!n) return 'Give the project a name.'
        if (w.data.projects.some((p) => p.name.toLowerCase() === n.toLowerCase())) return 'A project with that name already exists.'
        const { id, error } = await w.addProject(n)
        if (error) return error
        w.toggleExpanded(id)
        w.toast('Project added')
        return null
      }}
    >
      <Field label="Name">
        <input value={name} maxLength={60} placeholder="e.g. QuentoIQ" autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </Field>
    </Modal>
  )
}

function DomainDialog({ projectId }: { projectId?: string }) {
  const w = useW()
  const [project, setProject] = useState(projectId ?? w.scope.p ?? w.data.projects[0]?.id ?? '')
  const [name, setName] = useState('')
  return (
    <Modal
      title="New domain"
      submit="Add domain"
      onSubmit={async () => {
        const n = name.trim()
        if (!project) return 'Create a project first.'
        if (!n) return 'Give the domain a name.'
        if (w.data.domains.some((d) => d.project_id === project && d.name.toLowerCase() === n.toLowerCase())) {
          return 'This project already has a domain with that name.'
        }
        const { error } = await w.addDomain(project, n)
        if (error) return error
        if (!w.expanded[project]) w.toggleExpanded(project)
        w.toast('Domain added')
        return null
      }}
    >
      <Field label="Project">
        <select value={project} onChange={(e) => setProject(e.target.value)}>
          {w.data.projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </Field>
      <Field label="Name">
        <input value={name} maxLength={60} placeholder="e.g. Onboarding Tracker" autoComplete="off" onChange={(e) => setName(e.target.value)} />
      </Field>
    </Modal>
  )
}

/** Searchable domain dropdown. Typing something that doesn't exist offers to create it. */
function DomainPicker(props: {
  options: { id: string; name: string }[]
  value: string
  newName: string
  onPick: (id: string) => void
  onCreate: (name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const t = text.trim()
  const lower = t.toLowerCase()
  const matches = props.options.filter((o) => o.name.toLowerCase().includes(lower))
  const exact = props.options.some((o) => o.name.toLowerCase() === lower)
  const canCreate = !!t && !exact
  const label = props.newName || props.options.find((o) => o.id === props.value)?.name || ''
  const pick = (id: string) => {
    props.onPick(id)
    setOpen(false)
    setText('')
  }
  const create = () => {
    props.onCreate(t)
    setOpen(false)
    setText('')
  }
  return (
    <div className="combo">
      <input
        role="combobox"
        aria-expanded={open}
        aria-label="Domain"
        autoComplete="off"
        placeholder="No domain"
        value={open ? text : label}
        onFocus={() => {
          setText('')
          setOpen(true)
        }}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          setText(e.target.value)
          setOpen(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            if (!open) return
            if (matches.length && !(canCreate && !matches.length)) pick(matches[0].id)
            else if (canCreate) create()
            else pick('')
          } else if (e.key === 'Escape' && open) {
            e.stopPropagation()
            setOpen(false)
          }
        }}
      />
      {open && (
        <ul className="combolist" role="listbox">
          {!t && (
            <li role="option" aria-selected={!props.value && !props.newName} onMouseDown={(e) => { e.preventDefault(); pick('') }}>
              No domain
            </li>
          )}
          {matches.map((o) => (
            <li key={o.id} role="option" aria-selected={o.id === props.value && !props.newName} onMouseDown={(e) => { e.preventDefault(); pick(o.id) }}>
              {o.name}
            </li>
          ))}
          {canCreate && (
            <li className="create" role="option" aria-selected="false" onMouseDown={(e) => { e.preventDefault(); create() }}>
              + Create domain “{t}”
            </li>
          )}
          {t && !matches.length && !canCreate && <li className="none">No matches</li>}
        </ul>
      )}
    </div>
  )
}

function TaskDialog({ domainId, projectId }: { domainId?: string; projectId?: string }) {
  const w = useW()
  const { projects, domains } = w.data
  const d0 = domainId ? w.dom(domainId) : undefined
  const initProject = d0?.project_id ?? projectId ?? w.scope.p ?? projects[0]?.id ?? ''
  const [project, setProject] = useState(initProject)
  const [domain, setDomain] = useState(d0 ? d0.id : '')
  const [newDomain, setNewDomain] = useState('')
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<Status>('todo')
  const [notes, setNotes] = useState('')
  const [assignee, setAssignee] = useState(w.me)
  const doms = domains.filter((d) => d.project_id === project)
  const assignees = ['', ...w.memberIds(project)]
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      const dir = e.shiftKey ? -1 : 1
      if (e.code === 'KeyA') {
        e.preventDefault()
        setAssignee((a) => cycle(assignees, a, dir))
      } else if (e.code === 'KeyS') {
        e.preventDefault()
        setStatus((x) => cycle(STATUSES.map(([key]) => key), x, dir))
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  })
  return (
    <Modal
      title="New task"
      submit="Add task"
      onSubmit={async () => {
        if (!title.trim()) return 'Give the task a title.'
        let domainId: string | null = domain || null
        if (newDomain) {
          const same = domains.find((d) => d.project_id === project && d.name.toLowerCase() === newDomain.toLowerCase())
          if (same) domainId = same.id
          else {
            const made = await w.addDomain(project, newDomain)
            if (made.error) return made.error
            domainId = made.id
            if (!w.expanded[project]) w.toggleExpanded(project)
          }
        }
        const { id, error } = await w.addTask({ project_id: project, domain_id: domainId, title: title.trim(), status, notes: notes.trim(), assignee_id: assignee || null })
        if (error) return error
        if (status === 'done' && !w.effDone) {
          w.toast('Task added (hidden because done tasks are off)')
        } else {
          w.toast('Task added')
          w.openItem({ type: 'task', id })
        }
        return null
      }}
    >
      <Field label="Project">
        <select
          value={project}
          onChange={(e) => {
            setProject(e.target.value)
            setDomain('')
            setNewDomain('')
            setAssignee(w.memberIds(e.target.value).includes(w.me) ? w.me : '')
          }}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </Field>
      <div className="field">
        <span>Domain (optional)</span>
        <DomainPicker
          options={doms}
          value={domain}
          newName={newDomain}
          onPick={(id) => {
            setDomain(id)
            setNewDomain('')
          }}
          onCreate={(name) => {
            setDomain('')
            setNewDomain(name)
          }}
        />
      </div>
      <Field label="Title">
        <input autoFocus value={title} maxLength={120} placeholder="What needs doing?" autoComplete="off" onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Assignee (Alt+A)">
        <select value={assignee} onChange={(e) => setAssignee(e.target.value)}>
          <option value="">Unassigned</option>
          {w.memberIds(project).map((id) => (
            <option key={id} value={id}>{w.person(id)?.name}{id === w.me ? ' (you)' : ''}</option>
          ))}
        </select>
      </Field>
      <Field label="Status (Alt+S)">
        <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          {STATUSES.map(([k, l]) => (
            <option key={k} value={k}>{l}</option>
          ))}
        </select>
      </Field>
      <Field label="Notes (optional)">
        <textarea style={{ minHeight: 56 }} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
    </Modal>
  )
}

function SubDialog({ taskId }: { taskId: string }) {
  const w = useW()
  const task = w.data.tasks.find((t) => t.id === taskId)
  const [title, setTitle] = useState('')
  const [status, setStatus] = useState<Status>('todo')
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.altKey && e.code === 'KeyS') {
        e.preventDefault()
        setStatus((x) => cycle(STATUSES.map(([key]) => key), x, e.shiftKey ? -1 : 1))
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])
  return (
    <Modal
      title="New subtask"
      submit="Add subtask"
      text={task ? <>Under <b>{task.title}</b></> : undefined}
      onSubmit={async () => {
        if (!title.trim()) return 'Give the subtask a title.'
        const { error } = await w.addSubtask(taskId, title.trim(), status)
        if (error) return error
        w.toast('Subtask added')
        return null
      }}
    >
      <Field label="Title">
        <input value={title} maxLength={120} placeholder="Subtask title" autoComplete="off" onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Status (Alt+S)">
        <select value={status} onChange={(e) => setStatus(e.target.value as Status)}>
          {STATUSES.map(([k, l]) => (
            <option key={k} value={k}>{l}</option>
          ))}
        </select>
      </Field>
    </Modal>
  )
}

function MembersDialog({ projectId }: { projectId: string }) {
  const w = useW()
  const p = w.proj(projectId)
  const current = w.memberIds(projectId)
  const [picked, setPicked] = useState<string[]>(current)
  if (!p) return null
  const own = w.isOwner(p)
  const owner = w.person(p.user_id)
  const people = w.data.profiles.filter((u) => own || current.includes(u.id))
  return (
    <Modal
      title={`People on ${p.name}`}
      submit={own ? 'Save' : 'Close'}
      text={own ? 'Choose who can see this project and be assigned tasks in it. Only you, as its creator, can change this.' : `Only ${owner?.name ?? 'its creator'}, who created this project, can change who has access.`}
      onSubmit={async () => {
        if (!own) return null
        const err = await w.setMembers(projectId, picked)
        if (err) return err
        const removed = current.filter((id) => !picked.includes(id))
        w.toast(removed.length ? `${removed.map((id) => w.person(id)?.name).join(', ')} removed` : 'People updated')
        return null
      }}
    >
      <div className="mlist">
        {people.map((u) => {
          const on = picked.includes(u.id)
          const locked = u.id === p.user_id
          return (
            <label className="mrow" key={u.id}>
              {own && (
                <input
                  type="checkbox"
                  checked={on}
                  disabled={locked}
                  onChange={(e) => setPicked((cur) => (e.target.checked ? [...cur, u.id] : cur.filter((x) => x !== u.id)))}
                />
              )}
              <Avatar name={u.name} color={w.colorOf(u.id)} />
              <span className="mname">{u.name}{u.id === w.me ? ' (you)' : ''}</span>
              {locked ? <span className="role">Creator</span> : on ? <span className="role">Member</span> : null}
            </label>
          )
        })}
      </div>
    </Modal>
  )
}

function RenameDialog({ what, id }: { what: 'p' | 'd'; id: string }) {
  const w = useW()
  const current = what === 'p' ? w.proj(id) : w.dom(id)
  const [name, setName] = useState(current?.name ?? '')
  return (
    <Modal
      title={`Rename ${what === 'p' ? 'project' : 'domain'}`}
      submit="Save"
      onSubmit={async () => {
        const n = name.trim()
        if (!n) return 'The name can’t be empty.'
        if (what === 'p') {
          if (w.data.projects.some((p) => p.id !== id && p.name.toLowerCase() === n.toLowerCase())) return 'That name is already taken.'
          const err = await w.renameProject(id, n)
          if (err) return err
        } else {
          const d = w.dom(id)
          if (d && w.data.domains.some((x) => x.id !== id && x.project_id === d.project_id && x.name.toLowerCase() === n.toLowerCase())) {
            return 'That name is already taken in this project.'
          }
          const err = await w.renameDomain(id, n)
          if (err) return err
        }
        w.toast('Renamed')
        return null
      }}
    >
      <Field label="Name">
        <input value={name} maxLength={60} autoComplete="off" onFocus={(e) => e.currentTarget.select()} onChange={(e) => setName(e.target.value)} />
      </Field>
    </Modal>
  )
}

export function DialogHost() {
  const w = useW()
  const m = w.modal
  if (!m) return null
  switch (m.kind) {
    case 'project':
      return <ProjectDialog />
    case 'domain':
      return <DomainDialog projectId={m.projectId} />
    case 'task':
      return <TaskDialog domainId={m.domainId} projectId={m.projectId} />
    case 'sub':
      return <SubDialog taskId={m.taskId} />
    case 'members':
      return <MembersDialog projectId={m.projectId} />
    case 'rename':
      return <RenameDialog what={m.what} id={m.id} />
    case 'confirm':
      return (
        <Modal title={m.title} submit={m.label} danger text={<><b>{m.name}</b> {m.text}</>} onSubmit={m.onConfirm} />
      )
  }
}
