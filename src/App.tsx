import { useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { Auth } from './components/Auth'
import { DialogHost } from './components/Dialogs'
import { Details } from './components/Details'
import { GeneralNote } from './components/GeneralNote'
import { MainPane } from './components/MainPane'
import { Sticky } from './components/Notes'
import { Sidebar } from './components/Sidebar'
import { NoteOnly } from './components/NoteOnly'
import { Logo } from './components/ui'
import { WCtx } from './lib/ctx'
import { useToasts } from './lib/hooks'
import { useHotkeys } from './lib/keys'
import { useLiveSync } from './lib/live'
import { isConfigured, supabase } from './lib/supabase'
import { useWorkspace } from './lib/workspace'
import type { Toast } from './lib/workspace'

function Workspace({ session, toast }: { session: Session; toast: Toast }) {
  const w = useWorkspace(session, toast)
  useLiveSync(w.reload, session.user.id)
  useHotkeys(w)
  return (
    <WCtx.Provider value={w}>
      <div className="app">
        <Sidebar />
        <MainPane />
        <Details />
      </div>
      <Sticky />
      <GeneralNote />
      <DialogHost />
    </WCtx.Provider>
  )
}

function ConfigMissing() {
  return (
    <div className="authwrap">
      <div className="authcard">
        <Logo size={34} />
        <h1>Task Nook</h1>
        <p className="lead">
          The Supabase settings are missing. Set <b>VITE_SUPABASE_URL</b> and <b>VITE_SUPABASE_ANON_KEY</b> (see the README), then rebuild.
        </p>
      </div>
    </div>
  )
}

export default function App() {
  const { toasts, push } = useToasts()
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(!isConfigured)

  useEffect(() => {
    if (!isConfigured) return
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setReady(true)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  let body
  if (!isConfigured) body = <ConfigMissing />
  else if (!ready) body = <div className="authwrap"><span className="loading">Loading…</span></div>
  else if (!session) body = <Auth />
  else if (location.hash === '#/note') body = <NoteOnly key={session.user.id} userId={session.user.id} />
  else body = <Workspace key={session.user.id} session={session} toast={push} />

  return (
    <>
      {body}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast${t.kind === 'warn' ? ' warn' : ''}`}>{t.msg}</div>
        ))}
      </div>
    </>
  )
}
