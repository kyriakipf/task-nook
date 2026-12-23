import { useEffect, useRef, useState } from 'react'
import { useGeneralNote } from '../lib/generalNote'

/** A bare window with only the general note: open it with the link ending in #/note (e.g. from an OS shortcut). */
export function NoteOnly({ userId }: { userId: string }) {
  const note = useGeneralNote(userId)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'err'>('idle')
  const ta = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    document.title = 'Quick note'
    document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((l) => l.remove())
    const base = import.meta.env.BASE_URL
    for (const [href, type, sizes] of [
      [base + 'note-icon-256.png', 'image/png', '256x256'],
      [base + 'note-icon.svg', 'image/svg+xml', 'any'],
    ]) {
      const l = document.createElement('link')
      l.rel = 'icon'
      l.href = href
      l.type = type
      l.setAttribute('sizes', sizes)
      document.head.appendChild(l)
    }
    ta.current?.focus()
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void note.flush().then(() => window.close())
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [note])
  useEffect(() => {
    try {
      const w = 360
      const h = 420
      window.resizeTo(w, h)
      window.moveTo(screen.availLeft + screen.availWidth - w - 12, screen.availTop + screen.availHeight - h - 12)
    } catch {
      /* the browser may refuse; the window just keeps its size */
    }
  }, [])
  useEffect(() => {
    if (note.loaded) ta.current?.focus()
  }, [note.loaded])
  return (
    <div className="noteonly">
      <div className="noh">
        <span>General note</span>
        <span className="nos">{state === 'saving' ? 'Saving…' : state === 'saved' ? 'Saved' : state === 'err' ? 'Not saved' : ''}</span>
      </div>
      <textarea
        ref={ta}
        value={note.text}
        placeholder="Jot it down now, make tasks later…"
        aria-label="General note"
        onChange={(e) => {
          setState('saving')
          note.save(e.target.value, (err) => setState(err ? 'err' : 'saved'))
        }}
        onBlur={() => void note.flush()}
      />
      <div className="nof">Same note as in Task Nook · Esc closes this window</div>
    </div>
  )
}
