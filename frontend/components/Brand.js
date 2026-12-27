export function Icon({ name }) {
  return <i aria-hidden="true" className={'bi bi-' + name} />
}
export default function Brand() {
  return (
    <div className="brand">
      <span>
        <Icon name="check2-all" />
      </span>
      MyLife <b>Planner</b>
    </div>
  )
}
