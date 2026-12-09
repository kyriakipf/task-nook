import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { useW } from '../lib/ctx'
import { useGeneralNote } from '../lib/generalNote'
import { Ic } from './ui'

const POS_KEY = 'tasknook:gnote:pos'
const OPEN_KEY = 'tasknook:gnote:open'
const W = 340

interface Pos {
  x: number
  y: number
}
const clamp = (p: Pos, h = 340): Pos => ({
  x: Math.min(Math.max(8, p.x), Math.max(8, window.innerWidth - W - 8)),
  y: Math.min(Math.max(8, p.y), Math.max(8, window.innerHeight - Math.min(h, 120) - 8)),
})
function readPos(): Pos {
  try {
    const p = JSON.parse(localStorage.getItem(POS_KEY) ?? 'null') as Pos | null
    if (p && typeof p.x === 'number' && typeof p.y === 'number') return clamp(p)
  } catch {
    /* use the default */
  }
  return clamp({ x: window.innerWidth - W - 28, y: window.innerHeight - 420 })
}

/** A round button in the bottom-right corner that opens a larger sticky note you can drag anywhere. */
export function GeneralNote() {
  const w = useW()
  const note = useGeneralNote(w.me)
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) === '1'
    } catch {
      return false
    }
  })
  const [pos, setPos] = useState<Pos>(readPos)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const fade = useRef<number | undefined>(undefined)
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  const has = note.text.trim().length > 0

  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [open])
  useEffect(() => {
    const onResize = () => setPos((p) => clamp(p))
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useEffect(() => () => window.clearTimeout(fade.current), [])

  const write = (v: string) => {
    setState('saving')
    window.clearTimeout(fade.current)
    note.save(v, (e) => {
      if (e) {
        setState('idle')
        w.toast(e, 'warn')
        return
      }
      setState('saved')
      fade.current = window.setTimeout(() => setState('idle'), 1800)
    })
  }

  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d) setPos(clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy }))
  }
  const onUp = () => {
    if (!drag.current) return
    drag.current = null
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(pos))
    } catch {
      /* ignore */
    }
  }

  return (
    <>
      {!open && (
        <button
          type="button"
          className={`fab${has ? ' has' : ''}`}
          title="General note"
          aria-label={`Open general note${has ? ' (has content)' : ''}`}
          onClick={() => {
            setPos(readPos())
            setOpen(true)
          }}
        >
          <Ic n="note" s={20} />
          <i className="ndot" />
        </button>
      )}
      {open && (
        <div className="sticky big" style={{ left: pos.x, top: pos.y, width: W }} role="dialog" aria-label="General note">
          <div className="sthead grab" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
            <span className="sttitle">General note</span>
            <span className={`saveind${state !== 'idle' ? ' on' : ''}${state === 'saved' ? ' ok' : ''}`} aria-live="polite">
              {state === 'saving' && 'Saving…'}
              {state === 'saved' && (<><Ic n="check" />Saved</>)}
            </span>
            <button
              type="button"
              className="stx"
              aria-label="Close general note"
              onClick={() => {
                void note.flush()
                setOpen(false)
              }}
            >
              <Ic n="x" s={14} />
            </button>
          </div>
          <textarea
            value={note.text}
            placeholder="Anything on your mind… only you can see this."
            aria-label="General note"
            onChange={(e) => write(e.target.value)}
            onBlur={() => void note.flush()}
          />
          <div className="stfoot">
            <span className="stmeta">Private · drag the top bar to move</span>
          </div>
        </div>
      )}
    </>
  )
}
