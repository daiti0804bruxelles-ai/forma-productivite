import { useRef, useState } from 'react'
import type { MouseEvent, PointerEvent, ReactNode } from 'react'
import { ArrowRight, Check, Moon, Pencil, RotateCcw, Trash2 } from 'lucide-react'

const ACTION_WIDTH = 84
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'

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
 * Doigt levé : ouverte ou fermée selon la distance OU la vitesse du geste, avec une transition interrompable.
 */
export default function SwipeRow({ children, onComplete, onDelete, onPostpone, onExcuse, onEdit, excused = false, completeLabel = 'Terminer', done = false, className = '' }: Props) {
  const max = ((onComplete ? 1 : 0) + (onPostpone ? 1 : 0) + (onExcuse ? 1 : 0) + (onEdit ? 1 : 0) + (onDelete ? 1 : 0)) * ACTION_WIDTH
  const [isOpen, setIsOpen] = useState(false)
  const front = useRef<HTMLDivElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const offsetRef = useRef(0)
  const suppressClick = useRef(false)
  const gesture = useRef<{ x: number; y: number; base: number; axis: 'h' | 'v' | null; samples: { x: number; t: number }[] } | null>(null)

  /** Écrit la position directement sur l'élément (aucun rendu React pendant le geste). */
  const write = (value: number, transition: string) => {
    offsetRef.current = value
    const el = front.current
    if (el) { el.style.transition = transition; el.style.transform = value ? `translateX(${value}px)` : '' }
    if (actions.current) actions.current.style.visibility = value ? '' : 'hidden'
  }
  const settle = (value: number) => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    write(value, reduced ? 'none' : `transform 300ms ${EASE}`)
    // Le panneau reste visible jusqu'à la fin du retour, puis se cache.
    if (!value && actions.current) { actions.current.style.visibility = ''; window.setTimeout(() => { if (offsetRef.current === 0 && actions.current) actions.current.style.visibility = 'hidden' }, reduced ? 0 : 300) }
    setIsOpen(value !== 0)
  }
  const close = () => settle(0)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!max || (e.pointerType === 'mouse' && e.button !== 0)) return
    if ((e.target as Element).closest?.('[data-no-swipe]')) return
    // Position réelle, même en pleine transition : on peut rattraper la ligne en route.
    const t = front.current ? getComputedStyle(front.current).transform : 'none'
    const base = t && t !== 'none' ? new DOMMatrix(t).m41 : 0
    if (base !== offsetRef.current) write(base, 'none')
    gesture.current = { x: e.clientX, y: e.clientY, base, axis: null, samples: [{ x: e.clientX, t: performance.now() }] }
  }
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    if (!g) return
    // Un réordonnancement (glisser-déposer) a démarré : pas de glissement latéral en même temps.
    if (document.documentElement.dataset.sorting) { gesture.current = null; if (g.axis === 'h') settle(0); return }
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return
      g.axis = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v'
      if (g.axis === 'h') e.currentTarget.setPointerCapture(e.pointerId)
    }
    if (g.axis !== 'h') return
    const raw = g.base + dx
    // Au-delà des bords : la ligne résiste au lieu de s'arrêter net.
    write(raw > 0 ? raw * 0.2 : raw < -max ? -max + (raw + max) * 0.2 : raw, 'none')
    g.samples.push({ x: e.clientX, t: performance.now() }); if (g.samples.length > 6) g.samples.shift()
  }
  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current
    gesture.current = null
    if (!g || g.axis !== 'h') { if (g && offsetRef.current !== g.base) settle(g.base < -max / 2 ? -max : 0); return }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
    suppressClick.current = true
    window.setTimeout(() => { suppressClick.current = false }, 0)
    const first = g.samples[0], last = g.samples[g.samples.length - 1]
    const velocity = last.t > first.t ? (last.x - first.x) / (last.t - first.t) : 0 // px/ms, négatif = vers la gauche
    // Un petit coup de doigt rapide suffit ; sinon c'est la distance qui décide.
    const open = velocity < -0.4 ? true : velocity > 0.4 ? false : offsetRef.current < -max / 2
    settle(open ? -max : 0)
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
