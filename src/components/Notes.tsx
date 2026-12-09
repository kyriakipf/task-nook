import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useW } from '../lib/ctx'
import { Avatar, Ic } from './ui'

function fmt(iso: string) {
  return new Date(iso).toLocaleDateString('en', { month: 'short', day: 'numeric' })
}

/** The small note button at the end of a project's group row. A dot means your note has text. */
/** `scopeId` is the domain's id, or the project's id for tasks without a domain. */
export function NoteBtn({ scopeId, projectId, name }: { scopeId: string; projectId: string; name: string }) {
  const w = useW()
  const has = !!w.myNote(scopeId)?.text.trim()
  return (
    <button
      type="button"
      className={`notebtn${has ? ' has' : ''}`}
      title={`${has ? 'Open your note' : 'Add a note'} · ${name}`}
      aria-label={`Your note for ${name}${has ? ' (has content)' : ''}`}
      onClick={(e) => (w.noteOpen?.pid === scopeId ? w.closeNote() : w.openNote(scopeId, projectId, name, e.currentTarget))}
    >
      <Ic n="note" s={14} />
      <i className="ndot" />
    </button>
  )
}

export function Sticky() {
  const w = useW()
  const open = w.noteOpen
  if (!open) return null
  return <StickyInner key={open.pid} pid={open.pid} projectId={open.projectId} label={open.label} rect={open.rect} />
}

function StickyInner({ pid, projectId, label, rect }: { pid: string; projectId: string; label: string; rect: DOMRect }) {
  const w = useW()
  const project = { name: label }
  const box = useRef<HTMLDivElement>(null)
  const area = useRef<HTMLTextAreaElement>(null)
  const mine = w.myNote(pid)
  const [text, setText] = useState(mine?.text ?? '')
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [confirmClear, setConfirmClear] = useState(false)
  const fade = useRef<number | undefined>(undefined)
  const team = w.memberIds(projectId).length > 1
  const others = w.data.notes.filter((n) => n.scope_id === pid && n.user_id !== w.me && n.text.trim())

  const place = () => {
    const el = box.current
    if (!el) return
    const left = Math.min(Math.max(8, rect.right - el.offsetWidth), window.innerWidth - el.offsetWidth - 8)
    let top = rect.bottom + 6
    if (top + el.offsetHeight > window.innerHeight - 8) top = Math.max(8, rect.top - el.offsetHeight - 6)
    el.style.left = `${left}px`
    el.style.top = `${top}px`
  }
  useLayoutEffect(place, [w.notesAll, others.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const ta = area.current
    ta?.focus()
    ta?.setSelectionRange(ta.value.length, ta.value.length)
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (!t.closest('.sticky,.notebtn,.ov')) w.closeNote()
    }
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('mousedown', onDown)
      window.clearTimeout(fade.current)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (!project) return null
  const write = (v: string) => {
    setText(v)
    setState('saving')
    window.clearTimeout(fade.current)
    const err = w.saveNote(pid, projectId, v, (e) => {
      if (e) return setState('idle')
      setState('saved')
      fade.current = window.setTimeout(() => setState('idle'), 1800)
    })
    if (err) {
      setState('idle')
      w.toast(err, 'warn')
    }
  }
  const clear = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      window.setTimeout(() => setConfirmClear(false), 3000)
      return
    }
    setConfirmClear(false)
    write('')
    w.toast('Note cleared')
    area.current?.focus()
  }

  return (
    <div ref={box} className="sticky" id="sticky" role="dialog" aria-label={`Your note for ${project.name}`}>
      <div className="sthead">
        <span className="sttitle">{project.name} · {team ? 'my note' : 'note'}</span>
        <span className={`saveind${state !== 'idle' ? ' on' : ''}${state === 'saved' ? ' ok' : ''}`} aria-live="polite">
          {state === 'saving' && 'Saving…'}
          {state === 'saved' && (<><Ic n="check" />Saved</>)}
        </span>
        <button type="button" className="stx" aria-label="Close note" onClick={w.closeNote}><Ic n="x" s={14} /></button>
      </div>
      <textarea ref={area} placeholder={`Quick notes for ${project.name}…`} aria-label="Your note" value={text} onChange={(e) => write(e.target.value)} />
      <div className="stfoot">
        <span className="stmeta">{mine && text.trim() ? `Edited ${fmt(mine.updated_at)}` : 'Saves as you type'}</span>
        {text.trim() && (
          <button type="button" className={`stclear${confirmClear ? ' confirm' : ''}`} onClick={clear}>
            {confirmClear ? 'Click again to clear' : 'Clear'}
          </button>
        )}
      </div>
      {team && (
        <>
          <div className="stallrow">
            <button type="button" className="switch" role="switch" aria-checked={w.notesAll} aria-label="Show everyone’s notes" onClick={w.toggleNotesAll}>
              <i />
            </button>
            <span>Everyone’s notes</span>
          </div>
          {w.notesAll && (
            <div className="stothers">
              {others.length ? (
                others.map((n) => (
                  <div className="stn" key={n.user_id}>
                    <b><Avatar name={w.person(n.user_id)?.name} color={w.colorOf(n.user_id)} />{w.person(n.user_id)?.name}</b>
                    <span className="stdate">{fmt(n.updated_at)}</span>
                    <p>{n.text}</p>
                  </div>
                ))
              ) : (
                <p className="stnone">No one else has written a note here yet.</p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
