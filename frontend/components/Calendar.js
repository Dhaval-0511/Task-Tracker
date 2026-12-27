import {
  format,
  startOfWeek,
  startOfMonth,
  endOfMonth,
  endOfWeek,
  eachDayOfInterval,
  addDays,
} from 'date-fns'
import { iso, display, daysLeft } from '../lib/dates'
import { Icon } from './Brand'
export function summary(rows) {
  const count = rows.filter((r) => r.status_code === 'complete').length
  const pct = Math.round(
    rows.reduce(
      (sum, r) =>
        sum +
        (r.status_code === 'complete'
          ? 100
          : r.status_code === 'half'
            ? 50
            : 0),
      0,
    ) / (rows.length || 1),
  )
  return { count, pct }
}
export function Navigation({ date, daily, move, pick, reset }) {
  const first = startOfWeek(date, { weekStartsOn: 1 })
  const end = addDays(first, 6)
  return (
    <div className="controls">
      <button aria-label="Previous" onClick={() => move(-1)}>
        <Icon name="chevron-left" />
      </button>
      <strong>
        {daily
          ? display(iso(first)) + ' – ' + display(iso(end))
          : format(date, 'MMMM yyyy')}
      </strong>
      <button aria-label="Next" onClick={() => move(1)}>
        <Icon name="chevron-right" />
      </button>
      <button className="today" onClick={reset}>
        {daily ? 'Today' : 'This month'}
      </button>
      {daily && (
        <label className="picker" title="Jump to date">
          <Icon name="calendar3" />
          <input
            type="date"
            aria-label="Jump to date"
            value={iso(date)}
            onClick={(e) => e.target.showPicker?.()}
            onChange={(e) => {
              if (e.target.value) pick(e.target.value)
            }}
          />
        </label>
      )}
    </div>
  )
}
export function Week({ first, rows, selected, pick, day }) {
  return (
    <div className="week">
      {Array.from({ length: 7 }, (_, i) => {
        const d = addDays(first, i),
          key = iso(d),
          list = rows.filter((r) => r.task_date === key)
        const { count, pct } = summary(list)
        return (
          <button
            key={key}
            aria-pressed={selected === key}
            className={day === key ? 'now' : ''}
            onClick={() => pick(key)}
          >
            <strong>{format(d, 'EEEE')}</strong>
            <span>{display(key)}</span>
            <small>
              {count}/{list.length} done
            </small>
            <div className="meter">
              <div style={{ width: pct + '%' }} />
            </div>
          </button>
        )
      })}
    </div>
  )
}
export function Calendar({ date, rows, day, add }) {
  const dates = eachDayOfInterval({
    start: startOfWeek(startOfMonth(date), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(date), { weekStartsOn: 1 }),
  })
  return (
    <section className="glass calendar">
      <div className="grid">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((s) => (
          <small key={s}>{s}</small>
        ))}
        {dates.map((d) => {
          const k = iso(d)
          const list = rows.filter((r) => r.due_date === k && !r.is_done)
          return (
            <button
              key={k}
              aria-label={'Add reminder ' + display(k)}
              className={
                day === k
                  ? 'now'
                  : d.getMonth() !== date.getMonth()
                    ? 'outside'
                    : ''
              }
              onClick={() => add(k)}
            >
              {d.getDate()}
              <span>
                {list.slice(0, 3).map((r) => (
                  <i
                    key={r.id}
                    className={
                      daysLeft(k) <= r.alert_days_before ? 'urgent' : ''
                    }
                  />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      <div className="legend">
        <span>
          <i /> Upcoming
        </span>
        <span>
          <i className="urgent" /> Due soon or overdue
        </span>
      </div>
    </section>
  )
}
