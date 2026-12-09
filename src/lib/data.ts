import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'
import type { Domain, Member, Note, Profile, Project, Status, Subtask, Task } from './types'

export interface DataState {
  projects: Project[]
  domains: Domain[]
  tasks: Task[]
  subtasks: Subtask[]
  profiles: Profile[]
  members: Member[]
  notes: Note[]
}
const EMPTY: DataState = { projects: [], domains: [], tasks: [], subtasks: [], profiles: [], members: [], notes: [] }

type Notify = (msg: string, kind?: 'warn') => void
type DbResult = PromiseLike<{ error: { message: string } | null }>
type ItemPatch = Partial<{ title: string; status: Status; notes: string; waiting_on: string }>
export type TaskPatch = ItemPatch & { domain_id?: string | null; project_id?: string; assignee_id?: string | null }
export interface WriteOpts {
  /** Debounce the database write (ms). The screen updates immediately either way. */
  delay?: number
  done?: (error: string | null) => void
}
export interface Created {
  id: string
  error: string | null
}

const OFFLINE = 'You’re offline, so changes can’t be saved right now.'
const nowIso = () => new Date().toISOString()
const newId = () => crypto.randomUUID()

/** Blocked by / Waiting on drives the status: filling it blocks the item, clearing it unblocks. */
export function waitingPatch(item: { status: Status; waiting_on: string }, value: string): ItemPatch {
  const had = item.waiting_on.trim() !== ''
  const has = value.trim() !== ''
  const patch: ItemPatch = { waiting_on: value }
  if (!had && has && item.status !== 'done' && item.status !== 'blocked') patch.status = 'blocked'
  else if (had && !has && item.status === 'blocked') patch.status = 'todo'
  return patch
}

export function useData(userId: string, notify: Notify) {
  const [data, setData] = useState<DataState>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const ref = useRef<DataState>(data)
  const pending = useRef(new Map<string, { patch: Record<string, unknown>; timer: number }>())
  const pendingNotes = useRef(new Map<string, { projectId: string; text: string; timer: number; done?: (e: string | null) => void }>())

  const apply = useCallback((fn: (d: DataState) => DataState) => {
    const next = fn(ref.current)
    ref.current = next
    setData(next)
  }, [])

  const reload = useCallback(async () => {
    setLoading(true)
    const [p, d, t, s, pr, m, n] = await Promise.all([
      supabase.from('projects').select('*').order('created_at'),
      supabase.from('domains').select('*').order('created_at'),
      supabase.from('tasks').select('*').order('created_at'),
      supabase.from('subtasks').select('*').order('created_at'),
      supabase.from('profiles').select('*').order('email'),
      supabase.from('project_members').select('project_id,user_id'),
      supabase.from('project_notes').select('*'),
    ])
    const err = p.error || d.error || t.error || s.error || pr.error || m.error || n.error
    if (err) {
      setLoadError(err.message)
    } else {
      setLoadError(null)
      const next: DataState = {
        projects: (p.data ?? []) as Project[],
        domains: (d.data ?? []) as Domain[],
        tasks: (t.data ?? []) as Task[],
        subtasks: (s.data ?? []) as Subtask[],
        profiles: (pr.data ?? []) as Profile[],
        members: (m.data ?? []) as Member[],
        notes: (n.data ?? []) as Note[],
      }
      ref.current = next
      setData(next)
      setLoaded(true)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void reload()
  }, [userId, reload])

  // Pick up teammates' changes when coming back to the app.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible' && navigator.onLine && pending.current.size === 0 && !pendingNotes.current.size) void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [reload])

  // Run a database call; on failure, put the screen back in line with the server.
  const db = useCallback(
    async (op: DbResult): Promise<string | null> => {
      const { error } = await op
      if (error) {
        await reload()
        return error.message
      }
      return null
    },
    [reload],
  )

  const guard = (): string | null => (navigator.onLine ? null : OFFLINE)

  const write = useCallback(
    (table: 'tasks' | 'subtasks', id: string, patch: Record<string, unknown>, opts?: WriteOpts) => {
      const key = `${table}:${id}`
      const cur = pending.current.get(key)
      if (cur) window.clearTimeout(cur.timer)
      const merged = { ...(cur?.patch ?? {}), ...patch }
      const run = async () => {
        pending.current.delete(key)
        const error = await db(supabase.from(table).update(merged).eq('id', id))
        opts?.done?.(error)
        if (error) notify(error, 'warn')
      }
      const delay = opts?.delay ?? 0
      if (delay <= 0) {
        void run()
      } else {
        pending.current.set(key, { patch: merged, timer: window.setTimeout(() => void run(), delay) })
      }
    },
    [db, notify],
  )

  /* ---------- projects ---------- */
  const addProject = async (name: string): Promise<Created> => {
    const g = guard()
    if (g) return { id: '', error: g }
    const id = newId()
    const ts = nowIso()
    apply((d) => ({
      ...d,
      projects: [...d.projects, { id, user_id: userId, name, is_personal: false, created_at: ts, updated_at: ts }],
      members: [...d.members, { project_id: id, user_id: userId }],
    }))
    return { id, error: await db(supabase.from('projects').insert({ id, name })) }
  }
  const renameProject = async (id: string, name: string) => {
    const g = guard()
    if (g) return g
    apply((d) => ({ ...d, projects: d.projects.map((p) => (p.id === id ? { ...p, name } : p)) }))
    return db(supabase.from('projects').update({ name }).eq('id', id))
  }
  const deleteProject = async (id: string) => {
    const g = guard()
    if (g) return g
    apply((d) => {
      const tasks = new Set(d.tasks.filter((t) => t.project_id === id).map((t) => t.id))
      return {
        ...d,
        members: d.members.filter((m) => m.project_id !== id),
        notes: d.notes.filter((n) => n.project_id !== id),
        projects: d.projects.filter((p) => p.id !== id),
        domains: d.domains.filter((x) => x.project_id !== id),
        tasks: d.tasks.filter((t) => !tasks.has(t.id)),
        subtasks: d.subtasks.filter((s) => !tasks.has(s.task_id)),
      }
    })
    return db(supabase.from('projects').delete().eq('id', id))
  }
  /** Creator only. Removing someone unassigns their tasks in the project (a database trigger does the same). */
  const setMembers = async (project_id: string, userIds: string[]) => {
    const g = guard()
    if (g) return g
    const current = ref.current.members.filter((m) => m.project_id === project_id).map((m) => m.user_id)
    const add = userIds.filter((u) => !current.includes(u))
    const remove = current.filter((u) => !userIds.includes(u))
    if (!add.length && !remove.length) return null
    apply((d) => {
      return {
        ...d,
        members: [
          ...d.members.filter((m) => m.project_id !== project_id || !remove.includes(m.user_id)),
          ...add.map((user_id) => ({ project_id, user_id })),
        ],
        tasks: d.tasks.map((t) => (t.project_id === project_id && t.assignee_id && remove.includes(t.assignee_id) ? { ...t, assignee_id: null } : t)),
      }
    })
    if (remove.length) {
      const e = await db(supabase.from('project_members').delete().eq('project_id', project_id).in('user_id', remove))
      if (e) return e
    }
    if (add.length) return db(supabase.from('project_members').insert(add.map((user_id) => ({ project_id, user_id }))))
    return null
  }

  /* ---------- notes (one per person per project; teammates can read) ---------- */
  const flushNote = useCallback(
    async (pid: string) => {
      const cur = pendingNotes.current.get(pid)
      if (!cur) return
      window.clearTimeout(cur.timer)
      pendingNotes.current.delete(pid)
      const text = cur.text
      const op = text.trim()
        ? supabase.from('project_notes').upsert({ scope_id: pid, project_id: cur.projectId, user_id: userId, text, updated_at: nowIso() }, { onConflict: 'scope_id,user_id' })
        : supabase.from('project_notes').delete().eq('scope_id', pid).eq('user_id', userId)
      const error = await db(op)
      cur.done?.(error)
      if (error) notify(error, 'warn')
    },
    [db, notify, userId],
  )
  const saveNote = (pid: string, projectId: string, text: string, done?: (e: string | null) => void): string | null => {
    const g = guard()
    if (g) return g
    apply((d) => {
      const rest = d.notes.filter((n) => !(n.scope_id === pid && n.user_id === userId))
      return { ...d, notes: text.trim() ? [...rest, { scope_id: pid, project_id: projectId, user_id: userId, text, updated_at: nowIso() }] : rest }
    })
    const cur = pendingNotes.current.get(pid)
    if (cur) window.clearTimeout(cur.timer)
    pendingNotes.current.set(pid, { projectId, text, done, timer: window.setTimeout(() => void flushNote(pid), 500) })
    return null
  }
  const flushNotes = () => {
    for (const pid of [...pendingNotes.current.keys()]) void flushNote(pid)
  }

  /* ---------- domains ---------- */
  const addDomain = async (project_id: string, name: string): Promise<Created> => {
    const g = guard()
    if (g) return { id: '', error: g }
    const id = newId()
    const ts = nowIso()
    apply((d) => ({ ...d, domains: [...d.domains, { id, project_id, name, created_at: ts, updated_at: ts }] }))
    return { id, error: await db(supabase.from('domains').insert({ id, project_id, name })) }
  }
  const renameDomain = async (id: string, name: string) => {
    const g = guard()
    if (g) return g
    apply((d) => ({ ...d, domains: d.domains.map((x) => (x.id === id ? { ...x, name } : x)) }))
    return db(supabase.from('domains').update({ name }).eq('id', id))
  }
  const deleteDomain = async (id: string) => {
    const g = guard()
    if (g) return g
    apply((d) => {
      const tasks = new Set(d.tasks.filter((t) => t.domain_id === id).map((t) => t.id))
      return {
        ...d,
        domains: d.domains.filter((x) => x.id !== id),
        notes: d.notes.filter((n) => n.scope_id !== id),
        tasks: d.tasks.filter((t) => t.domain_id !== id),
        subtasks: d.subtasks.filter((s) => !tasks.has(s.task_id)),
      }
    })
    return db(supabase.from('domains').delete().eq('id', id))
  }

  /* ---------- tasks ---------- */
  const addTask = async (v: { project_id: string; domain_id: string | null; title: string; status: Status; notes: string; assignee_id: string | null }): Promise<Created> => {
    const g = guard()
    if (g) return { id: '', error: g }
    const id = newId()
    const ts = nowIso()
    apply((d) => ({ ...d, tasks: [...d.tasks, { id, ...v, waiting_on: '', created_at: ts, updated_at: ts }] }))
    return { id, error: await db(supabase.from('tasks').insert({ id, ...v })) }
  }
  /** Returns an error message (or null). The completion rule is also enforced by a database trigger. */
  const updateTask = (id: string, patch: TaskPatch, opts?: WriteOpts): string | null => {
    const g = guard()
    if (g) return g
    if (!ref.current.tasks.some((t) => t.id === id)) return 'That task no longer exists.'
    if (patch.status === 'done') {
      const open = ref.current.subtasks.filter((s) => s.task_id === id && s.status !== 'done').length
      if (open) {
        return `Finish the ${open} remaining subtask${open > 1 ? 's' : ''} first. A task can only be done once all its subtasks are.`
      }
    }
    apply((d) => ({ ...d, tasks: d.tasks.map((t) => (t.id === id ? { ...t, ...patch, updated_at: nowIso() } : t)) }))
    write('tasks', id, patch, opts)
    return null
  }
  const deleteTask = async (id: string) => {
    const g = guard()
    if (g) return g
    apply((d) => ({
      ...d,
      tasks: d.tasks.filter((t) => t.id !== id),
      subtasks: d.subtasks.filter((s) => s.task_id !== id),
    }))
    return db(supabase.from('tasks').delete().eq('id', id))
  }

  /* ---------- subtasks ---------- */
  const addSubtask = async (task_id: string, title: string, status: Status): Promise<Created> => {
    const g = guard()
    if (g) return { id: '', error: g }
    const id = newId()
    const ts = nowIso()
    const parent = ref.current.tasks.find((t) => t.id === task_id)
    const reopen = parent?.status === 'done' && status !== 'done'
    apply((d) => ({
      ...d,
      subtasks: [...d.subtasks, { id, task_id, title, status, notes: '', waiting_on: '', created_at: ts, updated_at: ts }],
      tasks: reopen ? d.tasks.map((t) => (t.id === task_id ? { ...t, status: 'todo' as Status } : t)) : d.tasks,
    }))
    if (reopen) notify('Task reopened: it has a new unfinished subtask')
    // A database trigger reopens the parent in the same transaction.
    return { id, error: await db(supabase.from('subtasks').insert({ id, task_id, title, status })) }
  }
  const updateSubtask = (id: string, patch: ItemPatch, opts?: WriteOpts): string | null => {
    const g = guard()
    if (g) return g
    const sub = ref.current.subtasks.find((s) => s.id === id)
    if (!sub) return 'That subtask no longer exists.'
    const parent = ref.current.tasks.find((t) => t.id === sub.task_id)
    const reopen = !!patch.status && patch.status !== 'done' && parent?.status === 'done'
    apply((d) => ({
      ...d,
      subtasks: d.subtasks.map((s) => (s.id === id ? { ...s, ...patch, updated_at: nowIso() } : s)),
      tasks: reopen ? d.tasks.map((t) => (t.id === sub.task_id ? { ...t, status: 'todo' as Status } : t)) : d.tasks,
    }))
    if (reopen) notify('Parent task reopened')
    write('subtasks', id, patch, opts)
    return null
  }
  const deleteSubtask = async (id: string) => {
    const g = guard()
    if (g) return g
    apply((d) => ({ ...d, subtasks: d.subtasks.filter((s) => s.id !== id) }))
    return db(supabase.from('subtasks').delete().eq('id', id))
  }

  return {
    data,
    loading,
    loaded,
    loadError,
    reload,
    actions: {
      addProject, renameProject, deleteProject, setMembers, saveNote, flushNotes,
      addDomain, renameDomain, deleteDomain,
      addTask, updateTask, deleteTask,
      addSubtask, updateSubtask, deleteSubtask,
    },
  }
}
