import type { CalendarEvent } from '../../types/api'
import { addDateDays, eventDateKeys } from './dateUtils'

export const noon = (key: string) => new Date(key + 'T12:00:00Z')
export const firstOfMonth = (key: string) => key.slice(0, 7) + '-01'
export const monday = (key: string) => addDateDays(key, -((noon(key).getUTCDay() + 6) % 7))
export function offsetMonth(key: string, amount: number) {
  const first = noon(firstOfMonth(key))
  first.setUTCMonth(first.getUTCMonth() + amount)
  return first.toISOString().slice(0, 10)
}
export function monthGrid(anchor: string) {
  const first = firstOfMonth(anchor)
  const start = monday(first)
  const end = offsetMonth(first, 1)
  const days: string[] = []
  for (let key = start; key < end || days.length % 7 !== 0; key = addDateDays(key, 1))
    days.push(key)
  return days
}
export function groupDates(events: CalendarEvent[]) {
  const groups = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    if (event.cancelled) continue
    for (const date of eventDateKeys(event)) {
      const day = groups.get(date) ?? []
      day.push(event)
      groups.set(date, day)
    }
  }
  for (const day of groups.values())
    day.sort(
      (a, b) =>
        Number(b.allDay) - Number(a.allDay) ||
        Date.parse(a.start) - Date.parse(b.start) ||
        a.title.localeCompare(b.title, 'de'),
    )
  return groups
}
export type Groups = ReturnType<typeof groupDates>
