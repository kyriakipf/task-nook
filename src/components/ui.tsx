import { Check, ChevronDown, ChevronRight, Clock, Inbox, LogOut, Menu, Moon, ListPlus, PanelLeftClose, Pencil, Plus, RefreshCw, Search, StickyNote, Sun, Trash2, Users, WifiOff, X } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { STATUS_LABEL } from '../lib/types'
import type { Status } from '../lib/types'

const ICONS = {
  right: ChevronRight, down: ChevronDown, plus: Plus, x: X, search: Search, moon: Moon, sun: Sun,
  edit: Pencil, trash: Trash2, check: Check, menu: Menu, inbox: Inbox, clock: Clock, logout: LogOut, wifioff: WifiOff, note: StickyNote, users: Users, refresh: RefreshCw, addtask: ListPlus, panelclose: PanelLeftClose,
}
export type IconName = keyof typeof ICONS

export function Ic({ n, s }: { n: IconName; s?: number }) {
  const C = ICONS[n]
  return <C className="i" aria-hidden="true" style={s ? { width: s, height: s } : undefined} />
}

export function Checkbox({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="cb"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </button>
  )
}

export const Badge = ({ status }: { status: Status }) => <span className={`badge b-${status}`}>{STATUS_LABEL[status]}</span>

export const rowKey = (fn: () => void) => (e: KeyboardEvent<HTMLElement>) => {
  if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault()
    fn()
  }
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="9" fill="var(--sage)" />
      <path d="M9 25V14a7 7 0 0 1 14 0v11z" fill="#fbf8f0" />
      <path d="M12.5 17.5l2.6 2.6 5-5.2" fill="none" stroke="var(--sage-d)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="23.5" cy="8" r="2.2" fill="var(--blush)" />
    </svg>
  )
}

const AVATAR_COLORS = ['#7f9d7d', '#c58b82', '#7a98b5', '#b89a62', '#9a86b3', '#6fa3a0']

/** Round initials badge. `color` comes from the person's stable position in the team list. */
export function Avatar({ name, color, size }: { name?: string; color?: string; size?: number }) {
  const px = size ? { width: size, height: size, fontSize: Math.round(size * 0.48) } : {}
  if (!name) return <span className="av none" title="Unassigned" style={px} />
  return (
    <span className="av" title={name} style={{ background: color ?? AVATAR_COLORS[0], ...px }}>
      {name[0].toUpperCase()}
    </span>
  )
}
export const colorAt = (i: number) => AVATAR_COLORS[((i % AVATAR_COLORS.length) + AVATAR_COLORS.length) % AVATAR_COLORS.length]
