/**
 * Petit moteur de ressort (façon iOS) pour les gestes : interrompable, part de la position actuelle
 * et reprend la vitesse du doigt au moment où on lâche.
 *
 * Réglages à la manière d'Apple : dampingRatio (1 = aucun dépassement, 0,8 = léger rebond)
 * et response (en secondes : plus c'est petit, plus c'est vif). Pas de durée fixe.
 */
export type SpringHandle = { stop: () => { value: number; velocity: number }; done: Promise<void> }
type Options = { from: number; to: number; velocity?: number /* px/ms */; dampingRatio?: number; response?: number; onUpdate: (value: number) => void; onDone?: () => void }

export const prefersReducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

export function animateSpring({ from, to, velocity = 0, dampingRatio = 1, response = 0.35, onUpdate, onDone }: Options): SpringHandle {
  let value = from, v = velocity * 1000 // px/s
  let frame = 0, last = 0, stopped = false
  let resolve: () => void = () => {}
  const done = new Promise<void>(r => { resolve = r })
  const finish = () => { onUpdate(to); value = to; v = 0; onDone?.(); resolve() }
  // Réduire les animations : on arrive directement, sans glissement ni rebond.
  if (prefersReducedMotion() || from === to && !velocity) { finish(); return { stop: () => ({ value: to, velocity: 0 }), done } }
  const k = (2 * Math.PI / response) ** 2 // raideur (masse 1)
  const c = 4 * Math.PI * dampingRatio / response // amortissement
  const step = (now: number) => {
    if (stopped) return
    const dt = Math.min(0.064, last ? (now - last) / 1000 : 1 / 60)
    last = now
    // Pas fins pour rester stable même sur un écran 60 Hz.
    for (let t = 0; t < dt; t += 1 / 240) {
      const h = Math.min(1 / 240, dt - t)
      v += (-k * (value - to) - c * v) * h
      value += v * h
    }
    if (Math.abs(v) < 2 && Math.abs(value - to) < 0.3) { finish(); return }
    onUpdate(value)
    frame = requestAnimationFrame(step)
  }
  frame = requestAnimationFrame(step)
  return {
    stop: () => { stopped = true; cancelAnimationFrame(frame); resolve(); return { value, velocity: v / 1000 } },
    done,
  }
}

/** Où un geste lancé finirait sa course (décélération façon défilement iOS). velocity en px/ms. */
export const project = (velocity: number, decelerationRate = 0.998) => velocity * decelerationRate / (1 - decelerationRate)

/** Résistance au-delà d'un bord : plus on tire, moins ça suit (formule iOS). */
export const rubberband = (overshoot: number, dimension: number, constant = 0.55) =>
  (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot))

/** Vitesse (px/ms) d'après les derniers points du geste. */
export function velocityOf(samples: { p: number; t: number }[], now = performance.now()) {
  if (samples.length < 2) return 0
  const last = samples[samples.length - 1]
  if (now - last.t > 100) return 0
  // Les 100 dernières ms seulement : un doigt immobile avant de lâcher n'a plus d'élan.
  const first = samples.find(s => last.t - s.t <= 100) ?? samples[0]
  return last.t > first.t ? (last.p - first.p) / (last.t - first.t) : 0
}
