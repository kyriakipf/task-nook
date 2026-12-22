import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { useW } from '../lib/ctx'
import { useGeneralNote } from '../lib/generalNote'
import { Ic } from './ui'

const POS_KEY = 'tasknook:gnote:pos'
const OPEN_KEY = 'tasknook:gnote:open'
const SIZE_KEY = 'tasknook:gnote:size'
const MIN_W = 260
const MIN_H = 220
const W = 340

interface Size {
  w: number
  h: number
}
function readSize(): Size {
  try {
    const p = JSON.parse(localStorage.getItem(SIZE_KEY) ?? 'null') as Size | null
    if (p && p.w >= MIN_W && p.h >= MIN_H) return p
  } catch {
    /* default */
  }
  return { w: W, h: 380 }
}
interface Pos {
  x: number
  y: number
}
const clamp = (p: Pos, h = 340, w = W): Pos => ({
  x: Math.min(Math.max(8, p.x), Math.max(8, window.innerWidth - w - 8)),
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
  const [size, setSize] = useState<Size>(readSize)
  const rz = useRef<{ corner: string; x: number; y: number; pos: Pos; size: Size } | null>(null)
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const fade = useRef<number | undefined>(undefined)
  const drag = useRef<{ dx: number; dy: number } | null>(null)
  const has = note.text.trim().length > 0
  const [confirmClear, setConfirmClear] = useState(false)

  useEffect(() => {
    const t = () => {
      setOpen((o) => {
        if (!o) setPos(readPos())
        return !o
      })
      window.setTimeout(() => document.querySelector<HTMLTextAreaElement>('.sticky.big .stx')?.focus(), 60)
    }
    window.addEventListener('tasknook:gnote', t)
    return () => window.removeEventListener('tasknook:gnote', t)
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0')
    } catch {
      /* ignore */
    }
  }, [open])
  useEffect(() => {
    const onResize = () => setPos((p) => clamp(p, 120, size.w))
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
    if (d) setPos(clamp({ x: e.clientX - d.dx, y: e.clientY - d.dy }, 120, size.w))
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

  const onResizeDown = (corner: string) => (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    rz.current = { corner, x: e.clientX, y: e.clientY, pos, size }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onResizeMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = rz.current
    if (!r) return
    const dx = e.clientX - r.x
    const dy = e.clientY - r.y
    let { x, y } = r.pos
    let { w: nw, h: nh } = r.size
    if (r.corner.includes('e')) nw = r.size.w + dx
    if (r.corner.includes('s')) nh = r.size.h + dy
    if (r.corner.includes('w')) {
      nw = r.size.w - dx
      x = r.pos.x + dx
    }
    if (r.corner.includes('n')) {
      nh = r.size.h - dy
      y = r.pos.y + dy
    }
    if (nw < MIN_W) {
      if (r.corner.includes('w')) x -= MIN_W - nw
      nw = MIN_W
    }
    if (nh < MIN_H) {
      if (r.corner.includes('n')) y -= MIN_H - nh
      nh = MIN_H
    }
    setSize({ w: nw, h: nh })
    setPos({ x, y })
  }
  const onResizeUp = () => {
    if (!rz.current) return
    rz.current = null
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify(size))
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
        <div className="sticky big" style={{ left: pos.x, top: pos.y, width: size.w, height: size.h }} role="dialog" aria-label="General note">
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
            <span className="stmeta">Private · drag the top bar to move, the corners to resize</span>
            {has && (
              <button
                type="button"
                className={`stclear${confirmClear ? ' confirm' : ''}`}
                onClick={() => {
                  if (!confirmClear) {
                    setConfirmClear(true)
                    window.setTimeout(() => setConfirmClear(false), 3000)
                    return
                  }
                  setConfirmClear(false)
                  write('')
                }}
              >
                {confirmClear ? 'Click again to clear' : 'Clear'}
              </button>
            )}
          </div>
          {['nw', 'ne', 'sw', 'se'].map((c) => (
            <div
              key={c}
              className={`rz ${c}`}
              onPointerDown={onResizeDown(c)}
              onPointerMove={onResizeMove}
              onPointerUp={onResizeUp}
              onPointerCancel={onResizeUp}
            />
          ))}
        </div>
      )}
    </>
  )
}
