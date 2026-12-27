import { useCallback, useRef, useState } from 'react'
import { addDays, parseISO } from 'date-fns'
import { api } from './api'
import { display, iso } from './dates'

// Keep writes alive across tab changes, but only retain the current list.
export function usePlannerRows(message) {
  const [result, setResult] = useState({})
  const [versions, setVersions] = useState({
    daily: 0,
    monthly: 0,
    reminders: 0,
  })
  const [pending, setPending] = useState({})
  const locks = useRef(new Set())
  const reading = useRef(null)
  const refresh = (kind) => setVersions((v) => ({ ...v, [kind]: v[kind] + 1 }))

  const load = useCallback(
    (path) => {
      const controller = new AbortController()
      // A slow list request may contain values from before a PATCH completed.
      const changes = new Map()
      reading.current = { path, changes }
      api(path, 'GET', undefined, controller.signal)
        .then((rows) => {
          if (controller.signal.aborted) return
          const merged = rows.map((row) =>
            changes.has(row.id) ? { ...row, ...changes.get(row.id) } : row,
          )
          setResult({ path, rows: merged })
        })
        .catch(() => {
          if (controller.signal.aborted) return
          setResult((old) =>
            old.path === path && old.rows ? old : { path, error: true },
          )
          message('Could not refresh the list. Check your connection.')
        })
        .finally(() => {
          if (reading.current?.changes === changes) reading.current = null
        })
      return () => controller.abort()
    },
    [message],
  )

  function commit(kind, id, fields) {
    const matches = (path) => path?.startsWith(kind + '?')
    if (matches(reading.current?.path)) reading.current.changes.set(id, fields)
    setResult((old) =>
      !matches(old.path) || !old.rows
        ? old
        : {
            ...old,
            rows: old.rows.map((row) =>
              row.id === id ? { ...row, ...fields } : row,
            ),
          },
    )
  }
  async function mutate(kind, row, status) {
    const key = kind + '/' + row.id
    if (locks.current.has(key)) return
    locks.current.add(key)
    const change = status ? { status_code: status } : {}
    setPending((p) => ({ ...p, [key]: change }))
    try {
      if (status) {
        const saved = await api(key, 'PATCH', change)
        commit(kind, row.id, { status_code: saved.status_code ?? status })
      } else if (kind === 'daily') {
        const copy = await api(key + '/tomorrow', 'POST')
        commit(kind, row.id, { moved_to_tomorrow: true })
        refresh(kind)
        message(
          copy.id
            ? 'Copied to ' + display(iso(addDays(parseISO(row.task_date), 1)))
            : 'Already copied to tomorrow',
        )
      } else {
        await api(key + '/done', 'PATCH')
        commit(kind, row.id, { is_done: true })
        refresh(kind)
        message('Reminder completed')
      }
    } catch (e) {
      // A dropped response can mean the server already committed the write.
      if (e.uncertain || e.status === 404) refresh(kind)
      message((row.title ? row.title.slice(0, 45) + ' — ' : '') + e.message)
    } finally {
      locks.current.delete(key)
      setPending((p) => {
        const next = { ...p }
        delete next[key]
        return next
      })
    }
  }
  return {
    result,
    load,
    versions,
    pending,
    mutate,
    refresh,
    done: (id) => mutate('reminders', { id }),
  }
}
