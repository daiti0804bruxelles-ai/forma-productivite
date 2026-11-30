import { useEffect, useRef, useState, type ReactNode } from 'react'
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

const reducedMotion = () =>
  document.documentElement.dataset.motion === 'reduce' || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/** Compte jusqu'à la nouvelle valeur quand elle change (jamais au premier affichage). */
function useCountUp(value: number, duration = 450) {
  const [shown, setShown] = useState(value)
  const from = useRef(value)
  useEffect(() => {
    const start = from.current
    from.current = value
    if (start === value || reducedMotion()) { setShown(value); return }
    let raf = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / duration)
      const eased = 1 - Math.pow(2, -10 * k)
      setShown(Math.round(start + (value - start) * (k === 1 ? 1 : eased)))
      if (k < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [value, duration])
  return shown
}

/** Au-delà, la jauge du jour devient continue : trop de segments ne se lisent plus. */
const MAX_SEGMENTS = 12

/** Haut de la page Aujourd'hui : série, XP gagnée aujourd'hui et jauge du jour (un segment par élément). */
export default function PlayerCard({ ledger, today, showXp, streak, day, status }: Props) {
  const gainedToday = showXp ? xpOnDay(ledger, today, dayKeyOf) : 0
  const shownXp = useCountUp(gainedToday)
  const prevXp = useRef(gainedToday)
  const [bump, setBump] = useState(0)
  useEffect(() => { if (gainedToday > prevXp.current) setBump(b => b + 1); prevXp.current = gainedToday }, [gainedToday])

  return <section className="player" aria-label="Ta journée">
    {(streak || showXp) && <div className="player-top">
      {streak}
      {showXp && <span className={`player-xp ${gainedToday > 0 ? '' : 'is-zero'}`}>
        <strong key={bump} className={bump ? 'is-bumping' : ''}>{shownXp > 0 ? `+${shownXp}` : '0'}</strong> <small>XP aujourd’hui</small>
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
