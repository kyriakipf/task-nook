import { useEffect } from 'react'
import { supabase } from './supabase'

const TABLES = ['projects', 'project_members', 'domains', 'tasks', 'subtasks', 'project_notes', 'profiles']

/**
 * Keeps the screen in step with teammates: refreshes when something changes on the server,
 * when the app is brought back to the front, when the connection returns, and once a minute as a safety net.
 */
export function useLiveSync(reload: () => Promise<void>, userId: string) {
  useEffect(() => {
    let timer: number | undefined
    const refresh = () => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (!navigator.onLine || document.visibilityState === 'hidden') return
        void reload()
      }, 800)
    }
    const channel = supabase.channel('tasknook-live')
    for (const table of TABLES) channel.on('postgres_changes', { event: '*', schema: 'public', table }, refresh)
    channel.subscribe()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', refresh)
    const poll = window.setInterval(refresh, 60000)
    return () => {
      window.clearTimeout(timer)
      window.clearInterval(poll)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', refresh)
      void supabase.removeChannel(channel)
    }
  }, [reload, userId])
}
