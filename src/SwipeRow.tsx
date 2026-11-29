import { useEffect, useRef, useState } from 'react'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { ArrowRight, Check, Moon, Pencil, RotateCcw, Trash2 } from 'lucide-react'
import { animateSpring, project, rubberband, velocityOf, type SpringHandle } from './spring'

const ACTION_WIDTH = 84

type Props = {
  children: ReactNode
  onComplete?: () => void
  onDelete?: () => void
  onPostpone?: () => void
  onExcuse?: () => void
  onEdit?: () => void
  excused?: boolean
  completeLabel?: string
  done?: boolean
  className?: string
}

/**
 * Ligne glissable vers la gauche (doigt ou souris) qui révèle « Terminer » et « Supprimer ».
 * Le défilement vertical reste natif ; les éléments marqués data-no-swipe (poignée de déplacement, menu) sont ignorés.
 * Les mêmes actions restent toujours disponibles autrement (case à cocher, menu), le geste n'est qu'un raccourci.
 * Doigt posé : la ligne suit le doigt 1:1 (transform écrit directement, sans rendu React), avec résistance aux bords.
 * Doigt levé : un ressort part de la vitesse du doigt vers le point le plus proche de là où le geste allait ;
 * on peut la rattraper à tout moment.
 */
export default function SwipeRow({ children, onComplete, onDelete, onPostpone, onExcuse, onEdit, excused = false, completeLabel = 'Terminer', done = false, className = '' }: Props) {
  const max = ((onComplete ? 1 : 0) + (onPostpone ? 1 : 0) + (onExcuse ? 1 : 0) + (onEdit ? 1 : 0) + (onDelete ? 1 : 0)) * ACTION_WIDTH
  const [isOpen, setIsOpen] = useState(false)
  const front = useRef<HTMLDivElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const offsetRef = useRef(0)
  const spring = useRef<SpringHandle | null>(null)
  const suppressClick = useRef(false)
  const gesture = useRef<{ x: number; y: number; base: number; axis: 'h' | 'v' | null; samples: { p: number; t: number }[] } | null>(null)

  /** Écrit la position directement sur l'élément (aucun rendu React pendant le geste). */
  const write = (value: number) => {
    offsetRef.current = value
    if (front.current) front.current.style.transform = Math.abs(value) > 0.05 ? `translateX(${value}px)` : ''
    if (actions.current) actions.current.style.visibility = Math.abs(value) > 0.05 ? '' : 'hidden'
  }
  /** Ressort vers ouvert/fermé, en reprenant la vitesse du doigt. Léger rebond seulement après un coup de doigt. */
  const settle = (target: number, velocity = 0) => {
    spring.current?.stop()
    const flick = Math.abs(velocity) > 0.3
    spring.current = animateSpring({ from: offsetRef.current, to: target, velocity, dampingRatio: flick ? 0.8 : 1, response: 0.32, onUpdate: write, onDone: () => { spring.current = null } })
    setIsOpen(target !== 0)
  }
  const close = () => settle(0)
  useEffect(() => () => { spring.current?.stop() }, [])

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!max || (e.pointerType === 'mouse' && e.button !== 0)) return
    if ((e.target as Element).closest?.('[data-no-swipe]')) return
    // Attrapée en plein mouvement : elle s'arrête sous le doigt, à sa position réelle.
    spring.current?.stop(); spring.current = null
    gesture.current = { x: e.clientX, y: e.clientY, base: offsetRef.current, axis: null, samples: [{ p: e.clientX, t: performance.now() }] }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (!g) return
    // Un réordonnancement (glisser-déposer) a démarré : pas de glissement latéral en même temps.
    if (document.documentElement.dataset.sorting) { gesture.current = null; if (g.axis === 'h') settle(0); return }
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.axis) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'
      if (g.axis === 'h') e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (g.axis !== 'h') return
    const raw = g.base + dx
    // Au-delà des bords : la ligne résiste de plus en plus au lieu de s'arrêter net.
    write(raw > 0 ? rubberband(raw, max) : raw < -max ? -max - rubberband(-max - raw, max) : raw)
    g.samples.push({ p: e.clientX, t: performance.now() }); if (g.samples.length > 8) g.samples.shift()
  }
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    gesture.current = null
    if (!g || g.axis !== 'h') { if (g && offsetRef.current !== 0 && offsetRef.current !== -max) settle(offsetRef.current < -max / 2 ? -max : 0); return }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    suppressClick.current = true
    window.setTimeout(() => { suppressClick.current = false }, 0)
    const velocity = velocityOf(g.samples) // px/ms, négatif = vers la gauche
    // On vise là où le geste allait (élan), puis le point d'arrêt le plus proche : un petit coup de doigt suffit.
    const projected = offsetRef.current + project(velocity)
    settle(Math.abs(projected + max) < Math.abs(projected) ? -max : 0, velocity)
  }
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) { e.preventDefault(); e.stopPropagation(); return }
    if (offsetRef.current !== 0) { e.preventDefault(); e.stopPropagation(); close() }
  }
  const run = (action?: () => void) => { close(); action?.() }

  return <div className={`swipe-row ${className}`}>
    {max > 0 && <div ref={actions} className="swipe-actions" aria-hidden={!isOpen} style={{ width: max, visibility: 'hidden' }}>
      {onComplete && <button type="button" className="swipe-complete" tabIndex={isOpen ? 0 : -1} onClick={() => run(onComplete)}>
        {done ? <RotateCcw size={18} /> : <Check size={19} strokeWidth={2.6} />}<span>{done ? 'Rouvrir' : completeLabel}</span>
      </button>}
      {onPostpone && <button type="button" className="swipe-postpone" tabIndex={isOpen ? 0 : -1} onClick={() => run(onPostpone)}>
        <ArrowRight size={18} /><span>Demain</span>
      </button>}
      {onExcuse && <button type="button" className="swipe-excuse" tabIndex={isOpen ? 0 : -1} onClick={() => run(onExcuse)}>
        {excused ? <RotateCcw size={18} /> : <Moon size={18} />}<span>{excused ? 'Rétablir' : 'Excuser'}</span>
      </button>}
      {onEdit && <button type="button" className="swipe-edit" tabIndex={isOpen ? 0 : -1} onClick={() => run(onEdit)}>
        <Pencil size={18} /><span>Modifier</span>
      </button>}
      {onDelete && <button type="button" className="swipe-delete" tabIndex={isOpen ? 0 : -1} onClick={() => run(onDelete)}>
        <Trash2 size={18} /><span>Supprimer</span>
      </button>}
    </div>}
    <div ref={front} className="swipe-front"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
      onClickCapture={onClickCapture}>
      {children}
    </div>
  </div>
}
