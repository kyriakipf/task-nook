import { useEffect } from 'react'
import type { W } from './workspace'

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

/** Move keyboard focus up/down through a list of focusable elements. */
function step(from: HTMLElement, list: HTMLElement[], dir: 1 | -1) {
  const i = list.indexOf(from)
  const next = list[i + dir]
  if (next) {
    next.focus()
    next.scrollIntoView({ block: 'nearest' })
    return true
  }
  return false
}

/**
 * Global keyboard shortcuts.
 *   N / Alt+N  new task     G / Alt+G  general note     /  search     B  toggle sidebar
 *   Up/Down move through rows and sidebar items, Left/Right collapse/expand a task row.
 *   In a dialog: Alt+A assignee, Alt+S status (Shift = backwards), Ctrl/Cmd+Enter submits, Esc closes.
 */
export function useHotkeys(w: W) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const inField = typing(t)
      const modalOpen = !!document.querySelector('.ov')

      if (modalOpen) {
        if (e.key === 'Escape') w.closeModal()
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
          e.preventDefault()
          document.querySelector<HTMLFormElement>('.ov form')?.requestSubmit()
        }
        return
      }

      // Alt shortcuts work even while typing
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.code === 'KeyN') {
          e.preventDefault()
          w.openModal({ kind: 'task' })
        } else if (e.code === 'KeyG') {
          e.preventDefault()
          window.dispatchEvent(new CustomEvent('tasknook:gnote'))
        }
        return
      }
      if (e.ctrlKey || e.metaKey) return

      if (!inField) {
        if (e.key === 'n') {
          e.preventDefault()
          w.openModal({ kind: 'task' })
          return
        }
        if (e.key === 'g') {
          e.preventDefault()
          window.dispatchEvent(new CustomEvent('tasknook:gnote'))
          return
        }
        if (e.key === '/') {
          e.preventDefault()
          document.querySelector<HTMLInputElement>('.search input')?.focus()
          return
        }
        if (e.key === 'b') {
          e.preventDefault()
          document.querySelector<HTMLElement>('.sbclose, .menu')?.click()
          return
        }
      }

      // Arrow navigation
      if (e.key === 'Escape' && t.matches?.('.search input')) {
        t.blur()
        return
      }
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !inField && !e.shiftKey) {
        const dir = e.key === 'ArrowDown' ? 1 : -1
        const row = t.closest?.('.main .row') as HTMLElement | null
        if (row && t === row) {
          e.preventDefault()
          step(row, [...document.querySelectorAll<HTMLElement>('.main .row')], dir)
          return
        }
        if (t.closest?.('.sidebar')) {
          const list = [...document.querySelectorAll<HTMLElement>('.sidebar button, .sidebar [tabindex="0"]')].filter((x) => x.offsetParent !== null)
          const cur = list.includes(t) ? t : (t.closest('[tabindex="0"]') as HTMLElement | null)
          if (cur) {
            e.preventDefault()
            step(cur, list, dir)
          }
          return
        }
        if (!document.activeElement || document.activeElement === document.body) {
          const first = document.querySelector<HTMLElement>('.main .row')
          if (first) {
            e.preventDefault()
            first.focus()
          }
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [w])
}

/** Cycle through a list of values (used by dialog shortcuts). */
export function cycle<T>(list: T[], cur: T, dir: 1 | -1): T {
  const i = list.indexOf(cur)
  return list[(i + dir + list.length) % list.length]
}
