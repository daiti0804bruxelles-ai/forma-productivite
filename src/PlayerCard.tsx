import type { ReactNode } from 'react'
import { xpOnDay, type XpLedger } from './xpEngine'
import { dayKeyOf } from './timeZone'

type Props = {
  ledger?: XpLedger
  today: string
  showXp: boolean
  /** La série (StreakFlame), si elle est affichée. */
  streak?: ReactNode
  /** Progression du jour, si elle est affichée et qu'il y a quelque chose à faire. */
  day?: { done: number; total: number; percent: number }
  /** Boosts, mode repos, joker… */
  status?: ReactNode
}

/** Au-delà, la jauge du jour devient continue : trop de segments ne se lisent plus. */
const MAX_SEGMENTS = 12

/** Haut de la page Aujourd'hui : série, XP gagnée aujourd'hui et jauge du jour (un segment par élément). */
export default function PlayerCard({ ledger, today, showXp, streak, day, status }: Props) {
  const gainedToday = showXp ? xpOnDay(ledger, today, dayKeyOf) : 0

  return <section className="player" aria-label="Ta journée">
    {(streak || showXp) && <div className="player-top">
      {streak}
      {showXp && <span className={`player-xp ${gainedToday > 0 ? '' : 'is-zero'}`}>
        <strong>{gainedToday > 0 ? `+${gainedToday}` : '0'}</strong> <small>XP aujourd’hui</small>
      </span>}
    </div>}
    {day && <div className="gauge gauge-day">
      <span className="gauge-label">Jour</span>
      <div className="gauge-track" role="progressbar" aria-label="Progression du jour" aria-valuemin={0} aria-valuemax={100} aria-valuenow={day.percent}>
        {day.total <= MAX_SEGMENTS
          ? Array.from({ length: day.total }, (_, i) => <span key={i} className={`gauge-seg ${i < day.done ? 'is-on' : ''}`} />)
          : <div className="gauge-fill" style={{ transform: `scaleX(${day.percent / 100})` }} />}
      </div>
      <span className="gauge-value">{day.done} / {day.total}</span>
    </div>}
    {status}
  </section>
}
