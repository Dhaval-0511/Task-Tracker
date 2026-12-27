'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { usePlannerRows } from '../../lib/usePlannerRows'
import { createContext, useState, useEffect, useCallback, useRef } from 'react'
import Brand, { Icon } from '../../components/Brand'
import { api } from '../../lib/api'
import { today, display, remaining } from '../../lib/dates'
export const Planner = createContext(null)
export default function Layout({ children }) {
  const path = usePathname()
  const [alerts, setAlerts] = useState([])
  const [day, setDay] = useState('')
  const [toast, notify] = useState('')
  const timer = useRef()
  useEffect(() => {
    let active = true
    let timeout
    let request = 0
    function lock() {
      document.body.hidden = true
      location.replace('/login')
    }
    async function check() {
      const current = ++request
      const start = Date.now()
      try {
        const { expiresAt, now } = await api('auth/me')
        if (!active || current !== request) return
        clearTimeout(timeout)
        const remainingMs = expiresAt - now - (Date.now() - start)
        if (remainingMs <= 0) return lock()
        document.body.hidden = false
        timeout = setTimeout(lock, remainingMs)
      } catch {
        if (active && current === request) lock()
      }
    }
    function visibility() {
      if (document.hidden) {
        request++
        document.body.hidden = true
      } else check()
    }
    check()
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pageshow', check)
    return () => {
      active = false
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pageshow', check)
    }
  }, [])
  const message = useCallback((s) => {
    notify(s)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => notify(''), 3500)
  }, [])
  const planner = usePlannerRows(message)
  const { done, pending, versions } = planner
  useEffect(() => {
    function sync() {
      setDay(today())
    }
    sync()
    const interval = setInterval(sync, 15000)
    window.addEventListener('focus', sync)
    return () => {
      clearInterval(interval)
      window.removeEventListener('focus', sync)
    }
  }, [])
  useEffect(() => {
    if (!day) return
    let active = true
    let controller
    function load() {
      controller?.abort()
      controller = new AbortController()
      api('alerts', 'GET', undefined, controller.signal)
        .then((a) => {
          if (active) setAlerts(a)
        })
        .catch((e) => {
          if (active && e.name !== 'AbortError')
            message('Alerts unavailable. Check your connection.')
        })
    }
    load()
    const interval = setInterval(load, 300000)
    window.addEventListener('focus', load)
    return () => {
      active = false
      controller?.abort()
      clearInterval(interval)
      window.removeEventListener('focus', load)
    }
  }, [day, versions.reminders, message])
  return (
    <Planner.Provider value={{ day, message, ...planner }}>
      <aside aria-live="polite">
        {alerts.map((a) => (
          <div className="alarm" key={a.reminder_id}>
            <Icon name="bell-fill" />
            <span>
              <strong>{a.title}</strong> · {display(a.due_date)} ·{' '}
              {remaining(a.days_left)}
            </span>
            <button
              disabled={!!pending['reminders/' + a.reminder_id]}
              onClick={() => done(a.reminder_id)}
            >
              {pending['reminders/' + a.reminder_id] ? 'Saving…' : 'Mark done'}
            </button>
          </div>
        ))}
      </aside>
      <header>
        <div className="wrap top">
          <Brand />
          <nav>
            {[
              ['daily', 'check2-square', 'Daily'],
              ['monthly', 'calendar3', 'Monthly'],
              ['reminders', 'bell', 'Reminders'],
            ].map(([key, icon, label]) => (
              <Link
                key={key}
                aria-current={path === '/' + key ? 'page' : undefined}
                href={'/' + key}
              >
                <Icon name={icon} />
                {label}
              </Link>
            ))}
          </nav>
          <div className="account">
            <span>DP</span>
            <button
              title="Log out"
              aria-label="Log out"
              onClick={async () => {
                try {
                  await api('auth/logout', 'POST')
                  location.replace('/login')
                } catch (e) {
                  message(e.message)
                }
              }}
            >
              <Icon name="box-arrow-right" />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap content">{day && children}</main>
      {toast && (
        <div className="notice" role="status">
          {toast}
        </div>
      )}
    </Planner.Provider>
  )
}
