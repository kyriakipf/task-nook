import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Logo } from './ui'

// Sign-in only. Accounts are created by the owner in the Supabase dashboard,
// and the database refuses any sign-up for an email that is not on its allow list.
export function Auth() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!email.trim() || !password) return setErr('Enter your email and password.')
    setBusy(true)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) setErr(error.message)
    setBusy(false)
  }

  return (
    <div className="authwrap">
      <form className="authcard" onSubmit={submit} noValidate>
        <Logo size={34} />
        <h1>Task Nook</h1>
        <p className="lead">Sign in to your tasks.</p>
        <label className="field">
          <span>Email</span>
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>Password</span>
          <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <p className="err" role="alert">{err}</p>
        <button type="submit" className="btn primary" disabled={busy}>Sign in</button>
      </form>
    </div>
  )
}
