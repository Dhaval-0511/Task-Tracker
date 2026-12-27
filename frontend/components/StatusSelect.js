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
