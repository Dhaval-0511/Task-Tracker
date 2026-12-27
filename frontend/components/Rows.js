import { Icon } from './Brand'
import { StatusSelect } from './StatusSelect'
import { display, remaining, daysLeft } from '../lib/dates'
export default function Rows({ list, kind, edit, mutate, done }) {
  return list.map((r) => {
    const finished = r.is_done || r.status_code === 'complete'
    const reminder = kind === 'reminders'
    const busy = !!r.saving
    const status = (statusCode) => mutate(kind, r, statusCode)
    return (
      <article
        aria-busy={busy}
        className={'task ' + (finished ? 'finished' : '')}
        key={r.id}
      >
        {reminder ? (
          <div className="category">
            <Icon name={r.icon} />
          </div>
        ) : (
          <button
            className="check"
            disabled={busy}
            aria-label={finished ? 'Reopen ' + r.title : 'Complete ' + r.title}
            onClick={() => status(finished ? 'pending' : 'complete')}
          >
            <Icon
              name={
                finished
                  ? 'check-circle-fill'
                  : r.status_code === 'half'
                    ? 'circle-half'
                    : 'circle'
              }
            />
          </button>
        )}
        <div className="details">
          <strong>{r.title}</strong>
          {busy && (
            <span className="save-indicator" role="status">
              <span
                className="spinner-border spinner-border-sm"
                aria-hidden="true"
              />{' '}
              Saving…
            </span>
          )}
          {reminder && (
            <small>
              {r.name} · {display(r.due_date)}
            </small>
          )}
          {r.notes && <p>{r.notes}</p>}
          {r.moved_to_tomorrow && (
            <small className="moved">
              <Icon name="arrow-right-circle" /> Moved to tomorrow
            </small>
          )}
          {reminder && !finished && (
            <small
              className={
                daysLeft(r.due_date) <= r.alert_days_before ? 'danger' : 'moved'
              }
            >
              {remaining(daysLeft(r.due_date))}
            </small>
          )}
        </div>
        <div className="actions">
          {reminder ? (
            finished ? (
              <span className="complete">Done</span>
            ) : (
              <button
                disabled={busy}
                title="Mark done"
                aria-label="Mark done"
                onClick={() => done(r.id)}
              >
                <Icon name="check-circle" />
              </button>
            )
          ) : (
            <StatusSelect
              value={r.status_code}
              onChange={status}
              disabled={busy}
            />
          )}
          {kind === 'daily' && (
            <button
              disabled={busy || r.moved_to_tomorrow}
              title="Set for tomorrow"
              aria-label="Set for tomorrow"
              className="tomorrow"
              onClick={() => mutate(kind, r)}
            >
              <Icon name="arrow-right-circle" />
              <span>Set for tomorrow</span>
            </button>
          )}
          <button
            disabled={busy}
            title="Edit"
            aria-label={'Edit ' + r.title}
            onClick={() => edit(r)}
          >
            <Icon name="pencil" />
          </button>
          <button
            disabled={busy}
            className="trash"
            title="Delete"
            aria-label={'Delete ' + r.title}
            onClick={() => edit({ ...r, remove: true })}
          >
            <Icon name="trash3" />
          </button>
        </div>
      </article>
    )
  })
}
