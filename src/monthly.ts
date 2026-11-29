/**
 * Tâches mensuelles : une tâche revient chaque mois à un jour précis.
 * monthDay : 1 à 31 (le 31 devient le dernier jour dans les mois plus courts) ou -1 = dernier jour du mois.
 */
const toDate = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const keyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const validMonthDay = (v: unknown) => v === undefined || (typeof v === 'number' && Number.isInteger(v) && (v === -1 || (v >= 1 && v <= 31)))

/** Date de l'occurrence dans un mois donné (month : 0-11). */
export function dayInMonth(year: number, month: number, monthDay: number) {
  const last = new Date(year, month + 1, 0).getDate()
  return keyOf(new Date(year, month, monthDay === -1 ? last : Math.min(monthDay, last)))
}

/** Première occurrence le jour même ou après `from`. */
export function nextMonthly(monthDay: number, from: string) {
  const d = toDate(from)
  const here = dayInMonth(d.getFullYear(), d.getMonth(), monthDay)
  return here >= from ? here : dayInMonth(d.getFullYear(), d.getMonth() + 1, monthDay)
}

/** Première occurrence strictement après `after`. */
export const nextMonthlyAfter = (monthDay: number, after: string) => {
  const d = toDate(after); d.setDate(d.getDate() + 1)
  return nextMonthly(monthDay, keyOf(d))
}

/** La tâche mensuelle tombe-t-elle ce jour-là ? */
export const occursMonthly = (monthDay: number, day: string) => { const d = toDate(day); return dayInMonth(d.getFullYear(), d.getMonth(), monthDay) === day }

/** « le 1er du mois », « le dernier jour du mois », « le 15 du mois ». */
export const monthDayLabel = (monthDay: number) => monthDay === -1 ? 'dernier jour du mois' : monthDay === 1 ? '1er du mois' : `le ${monthDay} du mois`

/** Clé XP : une validation par occurrence (la date prévue, même si faite en retard). */
export const taskXpKey = (t: { id: string; date: string; recurring?: boolean; monthDay?: number; dueDate?: string }) =>
  t.recurring ? `task:${t.id}:${t.date}` : t.monthDay ? `task:${t.id}:${t.dueDate || t.date}` : `task:${t.id}`

/** Quand on change la date d'une tâche mensuelle : le jour du mois suit la date choisie. */
export function monthDayFor(date: string, previous: number) {
  const d = toDate(date)
  const isLast = d.getDate() === new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  if (previous === -1 && isLast) return -1
  return d.getDate()
}
