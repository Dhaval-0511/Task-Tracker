import Modal from 'react-bootstrap/Modal'
import { useState } from 'react'
import { Icon } from './Brand'
const labels = {
  pending: 'Pending',
  not_done: 'Not Done',
  half: '50% Done',
  complete: 'Complete',
}
export function StatusSelect({ value, onChange, disabled }) {
  return (
    <div className={'status ' + value}>
      <span />
      <select
        aria-label="Status"
        name="status_code"
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {Object.entries(labels).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" />
    </div>
  )
}
export default function TaskModal({ kind, item, close, save, busy, noun }) {
  const [status, setStatus] = useState(item.status_code || 'pending')
  const [error, setError] = useState('')
  const reminder = kind === 'reminders'
  const month = kind === 'monthly'
  const key = reminder ? 'due_date' : month ? 'month_start' : 'task_date'
  async function submit(e) {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.currentTarget))
    if (month) data.month_start += '-01'
    if (reminder) {
      data.category_id = Number(data.category_id)
      data.alert_days_before = Number(data.alert_days_before)
      data.repeat_months = Number(data.repeat_months) || null
      data.is_done = !!data.is_done
    }
    try {
      await save(data)
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <Modal
      show
      centered
      onHide={busy ? () => {} : close}
      aria-labelledby="modal-title"
    >
      <form onSubmit={submit}>
        <Modal.Header closeButton>
          <h2 id="modal-title">
            {item.remove ? 'Delete' : item.id ? 'Edit' : 'Add'} {noun}
          </h2>
        </Modal.Header>
        <Modal.Body>
          {item.remove ? (
            <p>Delete “{item.title}”? This cannot be undone.</p>
          ) : (
            <>
              <label>
                Title
                <input
                  autoFocus
                  required
                  name="title"
                  className="form-control"
                  defaultValue={item.title}
                  maxLength={150}
                  pattern=".*\S.*"
                  placeholder={'Enter ' + noun + ' title'}
                />
              </label>
              <div className="pair">
                <label>
                  {month ? 'Month' : reminder ? 'Due date' : 'Date'}
                  <input
                    required
                    name={key}
                    className="form-control"
                    type={month ? 'month' : 'date'}
                    min={month ? '1000-01' : '1000-01-01'}
                    max={month ? '9999-12' : '9999-12-31'}
                    defaultValue={month ? item[key].slice(0, 7) : item[key]}
                  />
                </label>
                {reminder ? (
                  <label>
                    Category
                    <select
                      className="form-select"
                      name="category_id"
                      defaultValue={item.category_id || 1}
                    >
                      {[
                        'Deadline',
                        'Submission',
                        'Vehicle Insurance',
                        'Vehicle Service',
                        'Other',
                      ].map((n, i) => (
                        <option value={i + 1} key={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : (
                  <div>
                    Status
                    <StatusSelect value={status} onChange={setStatus} />
                  </div>
                )}
              </div>
              {reminder && (
                <div className="pair">
                  <label>
                    Alert days before
                    <input
                      className="form-control"
                      type="number"
                      name="alert_days_before"
                      min={0}
                      max={60}
                      required
                      defaultValue={item.alert_days_before ?? 2}
                    />
                  </label>
                  <label>
                    Repeat every (months)
                    <input
                      className="form-control"
                      type="number"
                      name="repeat_months"
                      min={1}
                      max={120}
                      placeholder="No repeat"
                      defaultValue={item.repeat_months}
                    />
                  </label>
                </div>
              )}
              <label>
                Notes <small>(optional)</small>
                <textarea
                  className="form-control"
                  name="notes"
                  maxLength={5000}
                  rows={3}
                  defaultValue={item.notes}
                />
              </label>
              {reminder && (
                <label>
                  <input
                    type="checkbox"
                    className="form-check-input me-2"
                    name="is_done"
                    defaultChecked={item.is_done}
                  />
                  Done
                </label>
              )}
            </>
          )}
          {error && (
            <div role="alert" className="danger">
              {error}
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <button type="button" onClick={close} disabled={busy}>
            Cancel
          </button>
          <button
            className={item.remove ? 'btn btn-danger' : 'primary'}
            disabled={busy}
          >
            {item.remove ? 'Delete' : item.id ? 'Save changes' : 'Add ' + noun}
          </button>
        </Modal.Footer>
      </form>
    </Modal>
  )
}
