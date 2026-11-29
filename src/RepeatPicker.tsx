import { monthDayLabel, nextMonthly } from './monthly'

type Props = { recurring: boolean; monthDay: number | null; date: string; today: string; onChange: (recurring: boolean, monthDay: number | null, date?: string) => void }

/** Répétition d'une tâche : jamais, chaque jour, ou chaque mois (1er, un jour précis, dernier jour). */
export default function RepeatPicker({ recurring, monthDay, date, today, onChange }: Props) {
  const mode = recurring ? 'day' : monthDay ? 'month' : 'none'
  const day = Number(date.slice(8))
  // La prochaine fois : à partir d'aujourd'hui.
  const pickMonth = (md: number) => onChange(false, md, nextMonthly(md, today))
  const custom = monthDay && monthDay > 1 ? monthDay : day > 1 ? day : 0
  const options = [{ md: 1, label: '1er' }, ...(custom ? [{ md: custom, label: `Le ${custom}` }] : []), { md: -1, label: 'Dernier jour' }]
  return <div className="field">
    <span>Répéter</span>
    <div className="chips">
      <button type="button" className="chip" aria-pressed={mode === 'none'} onClick={() => onChange(false, null)}>Jamais</button>
      <button type="button" className="chip" aria-pressed={mode === 'day'} onClick={() => onChange(true, null, today)}>Chaque jour</button>
      <button type="button" className="chip" aria-pressed={mode === 'month'} onClick={() => pickMonth(monthDay ?? 1)}>Chaque mois</button>
    </div>
    {mode === 'month' && <div className="chips repeat-month">{options.map(o => <button key={o.md} type="button" className="chip" aria-pressed={monthDay === o.md} onClick={() => pickMonth(o.md)}>{o.label}</button>)}</div>}
    <small className="settings-hint">{mode === 'day' ? 'Une nouvelle validation chaque jour · −1,5 XP si oubliée.' : mode === 'month' && monthDay ? `Revient le ${monthDayLabel(monthDay).replace(/^le /, '')} · une fois faite, elle repart au mois suivant.` : 'Une seule fois, à la date choisie.'}</small>
  </div>
}
