import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { useData } from './data'
import type { TaskPatch, WriteOpts } from './data'
import { useOnline, usePersisted } from './hooks'
import { colorAt } from '../components/ui'
import type { Domain, Project, Scope, Sel, Status, Subtask, Task } from './types'

export type Toast = (msg: string, kind?: 'warn') => void

export type ModalSpec =
  | { kind: 'project' }
  | { kind: 'domain'; projectId?: string }
  | { kind: 'task'; domainId?: string; projectId?: string }
  | { kind: 'sub'; taskId: string }
  | { kind: 'members'; projectId: string }
  | { kind: 'rename'; what: 'p' | 'd'; id: string }
  | { kind: 'confirm'; title: string; name: string; text: string; label: string; onConfirm: () => Promise<string | null> }

export type Selected =
  | { type: 'task'; item: Task; domain: Domain | undefined; project: Project }
  | { type: 'sub'; item: Subtask; parent: Task }

export interface Group {
  project: Project
  domain: Domain | null
  tasks: Task[]
}

function parseHash(): Scope {
  const m = window.location.hash.match(/^#\/p\/([0-9a-f-]+)(?:\/d\/([0-9a-f-]+))?/i)
  return m ? { p: m[1], d: m[2] ?? null } : { p: null, d: null }
}
const hashFor = (s: Scope) => (s.p ? `#/p/${s.p}${s.d ? `/d/${s.d}` : ''}` : '#/')

export function useWorkspace(session: Session, toast: Toast) {
  const online = useOnline()
  const store = useData(session.user.id, toast)
  const { data, actions } = store

  const [theme, setTheme] = usePersisted<'light' | 'dark'>('tasknook:theme', 'light')
  const [showDone, setShowDone] = usePersisted('tasknook:showDone', false)
  const [expanded, setExpanded] = usePersisted<Record<string, boolean>>('tasknook:expanded', {})
  const [collapsed, setCollapsed] = usePersisted<Record<string, boolean>>('tasknook:collapsed', {})
  const [scope, setScope] = useState<Scope>(parseHash)
  const [sel, setSel] = useState<Sel | null>(null)
  const [q, setQ] = useState('')
  const [fProject, setFProject] = useState('all')
  const [fDomain, setFDomain] = useState('all')
  const [fStatus, setFStatus] = useState('all')
  const [fAssignee, setFAssignee] = useState('all')
  const [notesAll, setNotesAll] = usePersisted('tasknook:notesAll', false)
  const [noteOpen, setNoteOpen] = useState<{ pid: string; projectId: string; label: string; rect: DOMRect } | null>(null)
  const [modal, setModal] = useState<ModalSpec | null>(null)
  const [sbOpen, setSbOpen] = useState(false)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', theme === 'dark' ? '#24211a' : '#f6f0e3')
  }, [theme])
  useEffect(() => {
    document.body.classList.toggle('sb-open', sbOpen)
  }, [sbOpen])

  /* ---------- lookups ---------- */
  const projMap = useMemo(() => new Map(data.projects.map((p) => [p.id, p])), [data.projects])
  const domMap = useMemo(() => new Map(data.domains.map((d) => [d.id, d])), [data.domains])
  const subsByTask = useMemo(() => {
    const m = new Map<string, Subtask[]>()
    for (const s of data.subtasks) {
      const a = m.get(s.task_id)
      if (a) a.push(s)
      else m.set(s.task_id, [s])
    }
    return m
  }, [data.subtasks])
  const proj = useCallback((id: string) => projMap.get(id), [projMap])
  const dom = useCallback((id: string) => domMap.get(id), [domMap])
  const subsOf = useCallback((taskId: string) => subsByTask.get(taskId) ?? [], [subsByTask])

  /* ---------- people ---------- */
  const me = session.user.id
  const profMap = useMemo(() => new Map(data.profiles.map((p) => [p.id, p])), [data.profiles])
  const person = useCallback((id: string | null | undefined) => (id ? profMap.get(id) : undefined), [profMap])
  const colorOf = useCallback(
    (id: string | null | undefined) => colorAt(Math.max(0, data.profiles.findIndex((p) => p.id === id))),
    [data.profiles],
  )
  const memberIds = useCallback(
    (pid: string) => data.members.filter((m) => m.project_id === pid).map((m) => m.user_id),
    [data.members],
  )
  const isOwner = useCallback((p: Project) => p.user_id === me && !p.is_personal, [me])
  const personal = data.projects.find((p) => p.is_personal && p.user_id === me)
  const shared = data.projects.filter((p) => !p.is_personal)
  const myNote = useCallback((pid: string) => data.notes.find((n) => n.scope_id === pid && n.user_id === me), [data.notes, me])
  const openNote = (pid: string, projectId: string, label: string, el: HTMLElement) => setNoteOpen({ pid, projectId, label, rect: el.getBoundingClientRect() })
  const closeNote = useCallback(() => {
    setNoteOpen(null)
    actions.flushNotes()
  }, [actions])

  /* ---------- navigation (hash based, works on static hosting) ---------- */
  useEffect(() => {
    const h = hashFor(scope)
    if (!scope.p && (window.location.hash === '' || window.location.hash === '#/')) return
    if (window.location.hash !== h) window.location.hash = h
  }, [scope])
  useEffect(() => {
    const onHash = () => {
      const next = parseHash()
      setScope((cur) => (cur.p === next.p && cur.d === next.d ? cur : next))
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!store.loaded) return
    if ((scope.p && !projMap.has(scope.p)) || (scope.d && !domMap.has(scope.d))) setScope({ p: null, d: null })
  }, [store.loaded, scope, projMap, domMap])

  const go = useCallback(
    (p?: string | null, d?: string | null) => {
      let pp = p ?? null
      const dd = d ?? null
      if (dd) {
        const dm = domMap.get(dd)
        if (dm) pp = dm.project_id
      }
      setScope({ p: pp, d: dd })
      setQ('')
      setFProject('all')
      setFDomain('all')
      setFStatus('all')
      setFAssignee('all')
      setNoteOpen(null)
      setSbOpen(false)
    },
    [domMap],
  )

  /* ---------- selection ---------- */
  const selected: Selected | null = useMemo(() => {
    if (!sel) return null
    if (sel.type === 'task') {
      const item = data.tasks.find((t) => t.id === sel.id)
      const domain = item?.domain_id ? domMap.get(item.domain_id) : undefined
      const project = item && projMap.get(item.project_id)
      return item && project ? { type: 'task', item, domain, project } : null
    }
    const item = data.subtasks.find((s) => s.id === sel.id)
    const parent = item && data.tasks.find((t) => t.id === item.task_id)
    return item && parent ? { type: 'sub', item, parent } : null
  }, [sel, data.tasks, data.subtasks, domMap, projMap])
  useEffect(() => {
    if (sel && store.loaded && !selected) setSel(null)
  }, [sel, selected, store.loaded])

  /* ---------- list ---------- */
  const effDone = showDone || fStatus === 'done'
  const visibleSubs = useCallback(
    (t: Task) => subsOf(t.id).filter((s) => effDone || s.status !== 'done'),
    [subsOf, effDone],
  )
  const query = q.trim().toLowerCase()

  const { groups, total } = useMemo(() => {
    const out: Group[] = []
    let count = 0
    for (const project of data.projects) {
      const doms: (Domain | null)[] = [...data.domains.filter((d) => d.project_id === project.id), null]
      for (const domain of doms) {
        if (scope.d && domain?.id !== scope.d) continue
        if (scope.p && project.id !== scope.p) continue
        if (!scope.p && fProject !== 'all' && project.id !== fProject) continue
        if (scope.p && !scope.d && fDomain !== 'all' && (fDomain === 'none' ? domain !== null : domain?.id !== fDomain)) continue
        const tasks = data.tasks
          .filter((t) => {
            if (t.project_id !== project.id || t.domain_id !== (domain?.id ?? null)) return false
            if (t.status === 'done' && !effDone) return false
            if (fAssignee !== 'all') {
              const want = fAssignee === 'me' ? me : fAssignee === 'none' ? null : fAssignee
              if (t.assignee_id !== want) return false
            }
            const subs = (subsByTask.get(t.id) ?? []).filter((s) => effDone || s.status !== 'done')
            if (fStatus !== 'all' && t.status !== fStatus && !subs.some((s) => s.status === fStatus)) return false
            if (query) {
              const hay = [t.title, t.notes, t.waiting_on, project.name, domain?.name ?? '', profMap.get(t.assignee_id ?? '')?.name ?? '']
              for (const s of subs) hay.push(s.title, s.notes, s.waiting_on)
              if (!hay.join('\n').toLowerCase().includes(query)) return false
            }
            return true
          })
          .sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done'))
        if (tasks.length) {
          out.push({ project, domain, tasks })
          count += tasks.length
        }
      }
    }
    return { groups: out, total: count }
  }, [data, subsByTask, scope, fProject, fDomain, fStatus, fAssignee, effDone, query, me, profMap])

  const openCounts = useMemo(() => {
    const byProject: Record<string, number> = {}
    const byDomain: Record<string, number> = {}
    for (const t of data.tasks) {
      if (t.status === 'done') continue
      if (t.domain_id) byDomain[t.domain_id] = (byDomain[t.domain_id] ?? 0) + 1
      byProject[t.project_id] = (byProject[t.project_id] ?? 0) + 1
    }
    return { byProject, byDomain }
  }, [data.tasks])

  /* ---------- item helpers ---------- */
  const report = (err: string | null) => {
    if (err) toast(err, 'warn')
    return err
  }
  const updateItem = (s: Sel, patch: TaskPatch, opts?: WriteOpts): string | null =>
    report(s.type === 'task' ? actions.updateTask(s.id, patch, opts) : actions.updateSubtask(s.id, patch, opts))
  const setStatus = (s: Sel, status: Status) => updateItem(s, { status })
  const toggleDone = (s: Sel) => {
    const item = s.type === 'task' ? data.tasks.find((t) => t.id === s.id) : data.subtasks.find((x) => x.id === s.id)
    if (item) setStatus(s, item.status === 'done' ? 'todo' : 'done')
  }

  const confirmDelete = (kind: 'p' | 'd' | 't' | 's', id: string) => {
    const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
    const done = (err: string | null) => {
      if (!err) toast('Deleted')
      return err
    }
    if (kind === 'p') {
      const p = projMap.get(id)
      if (!p) return
      const ds = data.domains.filter((d) => d.project_id === id)
      const n = data.tasks.filter((t) => t.project_id === id).length
      setModal({
        kind: 'confirm', title: 'Delete project?', name: p.name, label: 'Delete',
        text: `will be deleted together with its ${plural(ds.length, 'domain')} and ${plural(n, 'task')} (and their subtasks). This can’t be undone.`,
        onConfirm: async () => done(await actions.deleteProject(id)),
      })
    } else if (kind === 'd') {
      const d = domMap.get(id)
      if (!d) return
      const n = data.tasks.filter((t) => t.domain_id === id).length
      setModal({
        kind: 'confirm', title: 'Delete domain?', name: d.name, label: 'Delete',
        text: `will be deleted together with its ${plural(n, 'task')} (and their subtasks). This can’t be undone.`,
        onConfirm: async () => done(await actions.deleteDomain(id)),
      })
    } else if (kind === 't') {
      const t = data.tasks.find((x) => x.id === id)
      if (!t) return
      const n = subsOf(id).length
      setModal({
        kind: 'confirm', title: 'Delete task?', name: t.title, label: 'Delete',
        text: `${n ? `and its ${plural(n, 'subtask')} will be deleted` : 'will be deleted'}. This can’t be undone.`,
        onConfirm: async () => done(await actions.deleteTask(id)),
      })
    } else {
      const s = data.subtasks.find((x) => x.id === id)
      if (!s) return
      setModal({
        kind: 'confirm', title: 'Delete subtask?', name: s.title, label: 'Delete',
        text: 'will be deleted. This can’t be undone.',
        onConfirm: async () => {
          const parent = s.task_id
          const err = await actions.deleteSubtask(id)
          if (!err) setSel({ type: 'task', id: parent })
          return done(err)
        },
      })
    }
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (noteOpen) closeNote()
      else if (modal) setModal(null)
      else if (sel) setSel(null)
      else setSbOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, sel, noteOpen, closeNote])

  const signOut = () => void supabase.auth.signOut()

  return {
    ...store,
    ...actions,
    session, online, toast,
    theme, toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
    showDone, toggleShowDone: () => setShowDone((v) => !v),
    expanded, toggleExpanded: (id: string) => setExpanded((e) => ({ ...e, [id]: !e[id] })),
    collapsed, toggleCollapsed: (id: string) => setCollapsed((c) => ({ ...c, [id]: !c[id] })),
    scope, go, proj, dom, subsOf, visibleSubs,
    sel, selected, openItem: (s: Sel) => setSel(s), closeDetails: () => setSel(null),
    q, setQ, fProject, setFProject, fDomain, setFDomain, fStatus, setFStatus, fAssignee, setFAssignee,
    me, person, colorOf, memberIds, isOwner, personal, shared,
    notesAll, toggleNotesAll: () => setNotesAll((v) => !v), noteOpen, openNote, closeNote, myNote,
    effDone, groups, total, openCounts,
    modal, openModal: (m: ModalSpec) => setModal(m), closeModal: () => setModal(null),
    sbOpen, toggleSidebar: () => setSbOpen((v) => !v),
    updateItem, setStatus, toggleDone, confirmDelete, signOut,
  }
}

export type W = ReturnType<typeof useWorkspace>
