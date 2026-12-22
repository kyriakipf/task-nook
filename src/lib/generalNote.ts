import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from './supabase'

/** One private scratch note per person, not tied to any project. */
export function useGeneralNote(userId: string) {
  const CK = 'tasknook:gnote:text:' + userId
  const [text, setText] = useState(() => {
    try {
      return localStorage.getItem(CK) ?? ''
    } catch {
      return ''
    }
  })
  const [loaded, setLoaded] = useState(false)
  const dirty = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const done = useRef<((e: string | null) => void) | undefined>(undefined)
  const latest = useRef(text)

  const load = useCallback(async () => {
    if (dirty.current) return
    const { data } = await supabase.from('general_notes').select('text').eq('user_id', userId).maybeSingle()
    if (!dirty.current) {
      setText(data?.text ?? '')
      try {
        localStorage.setItem(CK, data?.text ?? '')
      } catch {
        /* ignore */
      }
      latest.current = data?.text ?? ''
    }
    setLoaded(true)
  }, [userId, CK])

  useEffect(() => {
    void load()
    const onVisible = () => document.visibilityState === 'visible' && void load()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [load])

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current)
    if (!dirty.current) return
    dirty.current = false
    const v = latest.current
    const { error } = await (v.trim()
      ? supabase.from('general_notes').upsert({ user_id: userId, text: v })
      : supabase.from('general_notes').delete().eq('user_id', userId))
    done.current?.(error ? error.message : null)
  }, [userId])

  const save = (v: string, cb?: (e: string | null) => void) => {
    setText(v)
    latest.current = v
    try {
      localStorage.setItem(CK, v)
    } catch {
      /* ignore */
    }
    dirty.current = true
    done.current = cb
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 500)
  }

  useEffect(() => () => void flush(), [flush])

  return { text, loaded, save, flush }
}
