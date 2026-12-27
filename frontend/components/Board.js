'use client'
import { useContext, useEffect, useState, useRef } from 'react'
import {
  addDays,
  addMonths,
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  parseISO,
} from 'date-fns'
import { Planner } from '../app/(planner)/layout'
import { api } from '../lib/api'
import { iso, display } from '../lib/dates'
import { Icon } from './Brand'
import { Week, Calendar, Navigation, summary } from './Calendar'
import Rows from './Rows'
import TaskModal from './TaskModal'
export default function Board({ kind }) {
  const { day, revision, refresh, message, done } = useContext(Planner)
  const daily = kind === 'daily',
    monthly = kind === 'monthly',
    reminders = kind === 'reminders'
  const noun = daily ? 'task' : monthly ? 'goal' : 'reminder'
  const [chosen, choose] = useState(null)
  const selected = chosen || day
  const pick = (k) => choose(k === day ? null : k)
  const date = parseISO(selected)
  const first = daily
    ? startOfWeek(date, { weekStartsOn: 1 })
    : startOfMonth(date)
  const last = daily ? addDays(first, 6) : endOfMonth(date)
  const path =
    kind +
    (monthly
      ? '?month=' + selected.slice(0, 7)
      : '?from=' + iso(first) + '&to=' + iso(last))
  const [result, setResult] = useState({})
  const [item, edit] = useState(null)
  const [busy, setBusy] = useState(false)
  const [version, reload] = useState(0)
  const strip = useRef(null)
  useEffect(() => {
    let active = true
    api(path)
      .then((rows) => {
        if (active) setResult({ path, rows })
      })
      .catch(() => {
        if (active) setResult({ path, error: true })
      })
    return () => {
      active = false
    }
  }, [path, version, revision])
  useEffect(() => {
    const el = strip.current?.querySelector('[aria-pressed=true]')
    if (!el) return
    const center = () => {
      el.parentElement.scrollLeft =
        el.offsetLeft - el.parentElement.clientWidth / 2 + el.clientWidth / 2
    }
    center()
    window.addEventListener('resize', center)
    return () => window.removeEventListener('resize', center)
  }, [selected])
  const rows = result.path === path ? result.rows || [] : []
  const list = daily
    ? rows.filter((r) => r.task_date === selected)
    : reminders
      ? [...rows].sort((a, b) => Number(a.is_done) - Number(b.is_done))
      : rows
  const { count, pct } = summary(list)
  const add = (k = selected) =>
    edit({ task_date: k, month_start: k, due_date: k })
  async function save(data) {
    setBusy(true)
    try {
      await api(
        kind + (item.id ? '/' + item.id : ''),
        item.remove ? 'DELETE' : item.id ? 'PUT' : 'POST',
        item.remove ? undefined : data,
      )
      if (!item.remove)
        pick(data.task_date || data.month_start || data.due_date)
      edit(null)
      reload((v) => v + 1)
      if (reminders) refresh()
      message(
        item.remove
          ? 'Deleted'
          : item.id
            ? 'Changes saved'
            : 'Added to your planner',
      )
    } finally {
      setBusy(false)
    }
  }
  async function mutate(row, suffix, method, body) {
    setBusy(true)
    if (body)
      setResult({
        path,
        rows: rows.map((r) => (r.id === row.id ? { ...r, ...body } : r)),
      })
    try {
      await api(kind + '/' + row.id + suffix, method, body)
      if (suffix) message('Copied to ' + display(iso(addDays(date, 1))))
    } catch (e) {
      setResult(result)
      message(e.message)
    } finally {
      setBusy(false)
      reload((x) => x + 1)
    }
  }
  const heading = daily
    ? selected === day
      ? 'Today’s tasks'
      : format(date, 'EEEE') + '’s tasks'
    : monthly
      ? 'Monthly goals'
      : 'Reminders'
  return (
    <>
      <section className="hero glass">
        <div>
          <div className="eyebrow">
            <Icon name={daily ? 'sun' : monthly ? 'bullseye' : 'bell'} />{' '}
            {daily
              ? format(date, 'EEEE') + ' · ' + display(selected)
              : format(date, 'MMMM yyyy')}
          </div>
          <h1>
            {daily ? 'Daily planner' : monthly ? 'Monthly goals' : 'Reminders'}
          </h1>
          <p>
            {daily
              ? 'Plan your week, one day at a time.'
              : monthly
                ? 'Track your progress for the month.'
                : 'Stay ahead of important dates.'}
          </p>
        </div>
        {monthly && (
          <div className="ring" style={{ '--pct': pct + '%' }}>
            <b>{pct}%</b>
          </div>
        )}
      </section>
      <div className="toolbar">
        <Navigation
          daily={daily}
          date={date}
          move={(n) =>
            pick(iso(daily ? addDays(date, 7 * n) : addMonths(date, n)))
          }
          pick={pick}
          reset={() => choose(null)}
        />
        <button className="primary" onClick={() => add()}>
          <Icon name="plus-lg" /> Add {noun}
        </button>
      </div>
      {daily && (
        <div ref={strip}>
          <Week
            first={first}
            day={day}
            selected={selected}
            pick={pick}
            rows={rows}
          />
        </div>
      )}
      <div className={reminders ? 'split' : ''}>
        {reminders && <Calendar date={date} rows={rows} day={day} add={add} />}
        <section className="glass tasks">
          <div className="section-title">
            <h2>
              {heading}
              <small>{list.length}</small>
            </h2>
            {!reminders && (
              <div className="progress-info">
                {count} of {list.length} complete
                <div className="meter">
                  <div style={{ width: pct + '%' }} />
                </div>
                <b>{pct}%</b>
              </div>
            )}
          </div>
          {result.path !== path ? (
            <div className="empty">Loading…</div>
          ) : result.error ? (
            <div className="empty">
              Couldn’t load your planner.
              <button onClick={() => reload((v) => v + 1)}>Retry</button>
            </div>
          ) : list.length ? (
            <Rows {...{ list, kind, edit, mutate, busy, done }} />
          ) : (
            <div className="empty">
              <div className="illustration">
                <Icon
                  name={
                    daily ? 'clipboard2-check' : monthly ? 'bullseye' : 'bell'
                  }
                />
                <Icon name="stars" />
              </div>
              <h3>No {noun}s yet</h3>
              <p>
                {daily
                  ? 'Add a task to start planning your day.'
                  : monthly
                    ? 'Set your first goal for this month.'
                    : 'Add a reminder or choose a calendar date.'}
              </p>
              <button onClick={() => add()}>
                <Icon name="plus-lg" /> Add {noun}
              </button>
            </div>
          )}
        </section>
      </div>
      {item && (
        <TaskModal
          {...{ kind, item, noun, busy, save }}
          close={() => edit(null)}
        />
      )}
    </>
  )
}
