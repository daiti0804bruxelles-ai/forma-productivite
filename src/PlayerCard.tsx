import type { ReactNode } from 'react'
import { nextRank, playerProgress, rankFor, xpOnDay, type XpLedger } from './xpEngine'
import { dayKeyOf } from './timeZone'

type Props = {
  ledger?: XpLedger
  today: string
  showLevel: boolean
  /** La série (StreakFlame), si elle est affichée. */
  streak?: ReactNode
  /** Progression du jour, si elle est affichée et qu'il y a quelque chose à faire. */
  day?: { done: number; total: number; percent: number }
  /** Boosts, mode repos, joker… */
  status?: ReactNode
}

/** Au-delà, la jauge du jour devient continue : trop de segments ne se lisent plus. */
const MAX_SEGMENTS = 12

/** Haut de la page Aujourd'hui : le personnage (niveau, rang, XP), sa série et la jauge du jour. */
export default function PlayerCard({ ledger, today, showLevel, streak, day, status }: Props) {
  const player = playerProgress(ledger)
  const rank = rankFor(player.level)
  const upcoming = nextRank(player.level)
  const gainedToday = xpOnDay(ledger, today, dayKeyOf)
  const xpRatio = player.required ? player.current / player.required : 0

  return <section className="player" aria-label="Ton personnage">
    {showLevel && <div className="player-id">
      <span className="player-level" role="img" aria-label={`Niveau ${player.level}`}>
        <span className="player-level-frame" aria-hidden="true" />
        <span className="player-level-copy" aria-hidden="true"><small>Niv.</small><strong>{player.level}</strong></span>
      </span>
      <div className="player-copy">
        <div className="player-rank">
          <strong>{rank ?? 'Sans rang'}</strong>
          {gainedToday > 0 && <span className="player-today">+{gainedToday} XP aujourd’hui</span>}
        </div>
        <small>{upcoming ? `${upcoming.name} au niveau ${upcoming.level}` : 'Rang maximal atteint'}</small>
        <div className="gauge gauge-xp">
          <span className="gauge-label">XP</span>
          <div className="gauge-track" role="progressbar" aria-label={`XP vers le niveau ${player.level + 1}`} aria-valuemin={0} aria-valuemax={player.required} aria-valuenow={player.current}>
            <div className="gauge-fill" style={{ transform: `scaleX(${Math.min(1, xpRatio)})` }} />
          </div>
          <span className="gauge-value">{player.current} / {player.required}</span>
        </div>
      </div>
    </div>}
    {(streak || day || status) && <div className="player-day">
      {streak}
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
    </div>}
  </section>
}
