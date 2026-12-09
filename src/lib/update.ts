import { useCallback, useEffect, useRef, useState } from 'react'
import type { Toast } from './workspace'

const entry = () => document.querySelector<HTMLScriptElement>('script[type=module][src*="assets/index-"]')?.src.split('/').pop() ?? null

/** Name of the newest deployed app bundle, read straight from the server (never from a cache). */
async function latestEntry(): Promise<string | null> {
  const res = await fetch(`${import.meta.env.BASE_URL}?v=${Date.now()}`, { cache: 'no-store' })
  if (!res.ok) return null
  const m = (await res.text()).match(/assets\/(index-[^"'\s]+\.js)/)
  return m ? m[1] : null
}

/** Finds out whether a newer version has been deployed, and installs it on request. */
export function useUpdater(toast: Toast) {
  const [available, setAvailable] = useState(false)
  const [busy, setBusy] = useState(false)
  const told = useRef(false)

  const check = useCallback(async (): Promise<boolean> => {
    try {
      const [now, latest] = await Promise.all([Promise.resolve(entry()), latestEntry()])
      const newer = !!now && !!latest && now !== latest
      setAvailable(newer)
      return newer
    } catch {
      return false
    }
  }, [])

  const apply = useCallback(async () => {
    setBusy(true)
    try {
      const reg = await navigator.serviceWorker?.getRegistration()
      await reg?.update()
      const worker = reg?.installing ?? reg?.waiting
      if (worker) {
        reg?.waiting?.postMessage({ type: 'SKIP_WAITING' })
        await new Promise<void>((resolve) => {
          if (worker.state === 'activated') return resolve()
          const t = window.setTimeout(resolve, 8000)
          worker.addEventListener('statechange', () => {
            if (worker.state === 'activated') {
              window.clearTimeout(t)
              resolve()
            }
          })
        })
      }
    } catch {
      /* fall through to a plain reload */
    }
    window.location.reload()
  }, [])

  const onClick = useCallback(async () => {
    if (busy) return
    if (available) return void apply()
    setBusy(true)
    const newer = await check()
    setBusy(false)
    if (newer) void apply()
    else toast('You’re on the latest version')
  }, [available, busy, apply, check, toast])

  useEffect(() => {
    const run = async () => {
      if (!navigator.onLine) return
      const newer = await check()
      if (newer && !told.current) {
        told.current = true
        toast('A new version is ready. Press Update in the sidebar.')
      }
    }
    void run()
    const onVisible = () => document.visibilityState === 'visible' && void run()
    document.addEventListener('visibilitychange', onVisible)
    const id = window.setInterval(() => void run(), 15 * 60 * 1000)
    return () => {
      document.removeEventListener('visibilitychange', onVisible)
      window.clearInterval(id)
    }
  }, [check, toast])

  return { available, busy, onClick }
}
