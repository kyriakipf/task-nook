export type Status = 'todo' | 'progress' | 'feedback' | 'blocked' | 'done'

export const STATUSES: [Status, string][] = [
  ['todo', 'To do'],
  ['progress', 'In progress'],
  ['feedback', 'Pending feedback'],
  ['blocked', 'Blocked'],
  ['done', 'Done'],
]
export const STATUS_LABEL = Object.fromEntries(STATUSES) as Record<Status, string>

export interface Project {
  id: string
  user_id: string
  name: string
  is_personal: boolean
  created_at: string
  updated_at: string
}
export interface Domain {
  id: string
  project_id: string
  name: string
  created_at: string
  updated_at: string
}
interface Item {
  id: string
  title: string
  status: Status
  notes: string
  waiting_on: string
  created_at: string
  updated_at: string
}
export interface Task extends Item {
  domain_id: string | null
  project_id: string
  assignee_id: string | null
}
export interface Subtask extends Item {
  task_id: string
}

export type Sel = { type: 'task' | 'sub'; id: string }
export interface Scope {
  p: string | null
  d: string | null
}

export interface Profile {
  id: string
  email: string
  name: string
}
export interface Member {
  project_id: string
  user_id: string
}
export interface Note {
  scope_id: string
  project_id: string
  user_id: string
  text: string
  updated_at: string
}
