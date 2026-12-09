import { Check, ChevronDown, ChevronRight, Clock, Inbox, LogOut, Menu, Moon, Pencil, Plus, Search, Sun, Trash2, WifiOff, X } from 'lucide-react'
import type { KeyboardEvent } from 'react'
import { STATUS_LABEL } from '../lib/types'
import type { Status } from '../lib/types'

const ICONS = {
  right: ChevronRight, down: ChevronDown, plus: Plus, x: X, search: Search, moon: Moon, sun: Sun,
  edit: Pencil, trash: Trash2, check: Check, menu: Menu, inbox: Inbox, clock: Clock, logout: LogOut, wifioff: WifiOff,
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
