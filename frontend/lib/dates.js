import { format, parseISO, differenceInCalendarDays } from 'date-fns'
export const iso = (d) => format(d, 'yyyy-MM-dd')
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Kolkata' }).format(
    new Date(),
  )
export const display = (d) => format(parseISO(d), 'dd/MM/yy')
export const daysLeft = (d) =>
  differenceInCalendarDays(parseISO(d), parseISO(today()))
export function remaining(n) {
  const days = Math.abs(n) === 1 ? 'day' : 'days'
  return n < 0
    ? 'Overdue by ' + -n + ' ' + days
    : n === 0
      ? 'Due today'
      : 'In ' + n + ' ' + days
}
