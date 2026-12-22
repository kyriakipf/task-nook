import { Check, ChevronDown, ChevronRight, Clock, Inbox, LogOut, Menu, Moon, ListPlus, PanelLeftClose, Pencil, Plus, RefreshCw, Search, StickyNote, Sun, Trash2, Users, WifiOff, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useW } from '../lib/ctx'
import { STATUS_LABEL, STATUSES } from '../lib/types'
import type { Sel, Status } from '../lib/types'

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

export const BadgeStatic = ({ status }: { status: Status }) => <span className={`badge b-${status}`}>{STATUS_LABEL[status]}</span>

export const rowKey =
  (open: () => void, extra?: { done?: () => void; collapse?: (c: boolean) => void }) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' && e.shiftKey && extra?.done) {
      e.preventDefault()
      extra.done()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      open()
    } else if (e.key === 'ArrowLeft' && extra?.collapse) {
      e.preventDefault()
      extra.collapse(true)
    } else if (e.key === 'ArrowRight' && extra?.collapse) {
      e.preventDefault()
      extra.collapse(false)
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

export function Badge({ status, sel }: { status: Status; sel?: Sel }) {
  const w = useW()
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null)
  useEffect(() => {
    if (!pos) return
    const close = () => setPos(null)
    const key = (e: globalThis.KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('mousedown', close)
    window.addEventListener('scroll', close, true)
    window.addEventListener('keydown', key)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('keydown', key)
    }
  }, [pos])
  if (!sel) return <BadgeStatic status={status} />
  return (
    <>
      <button
        type="button"
        className={`badge b-${status} badgebtn`}
        title="Change status"
        onClick={(e) => {
          e.stopPropagation()
          const r = e.currentTarget.getBoundingClientRect()
          setPos({ x: Math.max(8, Math.min(r.right - 140, window.innerWidth - 148)), y: Math.min(r.bottom + 4, window.innerHeight - 190) })
        }}
      >
        {STATUS_LABEL[status]}
      </button>
      {pos && (
        <div className="stmenu" style={{ left: pos.x, top: pos.y }} onMouseDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
          {STATUSES.map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={k === status ? 'on' : ''}
              onClick={() => {
                setPos(null)
                if (k !== status) w.setStatus(sel, k)
              }}
            >
              <i className={`b-${k}`} />
              {label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}
