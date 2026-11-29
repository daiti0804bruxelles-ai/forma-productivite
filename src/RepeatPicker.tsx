import type { ReactNode } from 'react'
import { monthDayLabel, nextMonthly } from './monthly'

type Props = {
  /** Deuxième choix : « Chaque jour » (tâches) ou « Chaque semaine » (activités). */
  periodic: { label: string; active: boolean; onSelect: () => void; hint: string }
  monthDay: number | null; date: string; today: string
  onMonth: (monthDay: number, date: string) => void
  onNone: () => void
  /** Choix des jours de la semaine, affiché sous « Chaque semaine ». */
  children?: ReactNode
}

/** Répétition : jamais, chaque jour/semaine, ou chaque mois (1er, un jour précis, dernier jour). */
export default function RepeatPicker({ periodic, monthDay, date, today, onMonth, onNone, children }: Props) {
  const mode = periodic.active ? 'periodic' : monthDay ? 'month' : 'none'
  const day = Number(date.slice(8))
  // La prochaine fois : à partir d'aujourd'hui.
  const pickMonth = (md: number) => onMonth(md, nextMonthly(md, today))
  const custom = monthDay && monthDay > 1 ? monthDay : day > 1 ? day : 0
  const options = [{ md: 1, label: '1er' }, ...(custom ? [{ md: custom, label: `Le ${custom}` }] : []), { md: -1, label: 'Dernier jour' }]
  return <div className="field">
    <span>Répéter</span>
    <div className="chips">
      <button type="button" className="chip" aria-pressed={mode === 'none'} onClick={onNone}>Jamais</button>
      <button type="button" className="chip" aria-pressed={mode === 'periodic'} onClick={periodic.onSelect}>{periodic.label}</button>
      <button type="button" className="chip" aria-pressed={mode === 'month'} onClick={() => pickMonth(monthDay ?? 1)}>Chaque mois</button>
    </div>
    {mode === 'periodic' && children}
    {mode === 'month' && <div className="chips repeat-month">
      {options.map(o => <button key={o.md} type="button" className="chip" aria-pressed={monthDay === o.md} onClick={() => pickMonth(o.md)}>{o.label}</button>)}
    </div>}
    <small className="settings-hint">{mode === 'periodic' ? periodic.hint : mode === 'month' && monthDay ? `Revient le ${monthDayLabel(monthDay).replace(/^le /, '')} · change la date ci-dessous pour un autre jour.` : 'Une seule fois, à la date choisie.'}</small>
  </div>
}
