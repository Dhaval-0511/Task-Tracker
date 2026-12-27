'use client'
import { useState } from 'react'
import { api } from '../../lib/api'
import Brand, { Icon } from '../../components/Brand'
export default function Login() {
  const [show, toggle] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    try {
      await api(
        'auth/login',
        'POST',
        Object.fromEntries(new FormData(e.currentTarget)),
      )
      location.replace('/daily')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <main className="login">
      <section className="glass access">
        <div className="scene">
          <Brand />
          <div>
            <h1>
              One day
              <br />
              at a time.
            </h1>
            <p>
              Your tasks, goals and reminders
              <br />
              in one quiet place.
            </p>
          </div>
        </div>
        <form onSubmit={submit}>
          <span className="lock">
            <Icon name="shield-lock" />
          </span>
          <h2>Welcome back</h2>
          <p>Sign in to your personal planner.</p>
          <label htmlFor="username">Username</label>
          <div className="field">
            <Icon name="person" />
            <input
              id="username"
              name="username"
              autoComplete="username"
              required
              placeholder="Enter your username"
              maxLength={50}
            />
          </div>
          <label htmlFor="password">Password</label>
          <div className="field">
            <Icon name="lock" />
            <input
              id="password"
              name="password"
              autoComplete="current-password"
              type={show ? 'text' : 'password'}
              required
              placeholder="Enter your password"
              minLength={12}
              maxLength={72}
            />
            <button
              type="button"
              aria-label={show ? 'Hide password' : 'Show password'}
              onClick={() => toggle(!show)}
            >
              <Icon name={show ? 'eye-slash' : 'eye'} />
            </button>
          </div>
          {error && (
            <div className="danger" role="alert">
              {error}
            </div>
          )}
          <button className="primary w-100 mt-4" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'} <Icon name="arrow-right" />
          </button>
        </form>
      </section>
    </main>
  )
}
