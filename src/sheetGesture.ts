/**
 * Glisser vers le bas pour fermer, sur toutes les fiches du bas (.sheet, et .modal sur téléphone).
 *
 * Deux phases :
 * - doigt posé : la fiche suit le doigt 1:1 (transform écrit directement, aucun rendu React, aucune transition) ;
 *   le voile derrière s'éclaircit au même rythme (une seule source : la distance glissée) ;
 *   vers le haut, résistance élastique au lieu d'un arrêt sec.
 * - doigt levé : on projette où le geste allait (élan) et on choisit ouverte/fermée d'après ce point ;
 *   un ressort part de la vitesse du doigt (aucune couture entre glisser et animer) et reste rattrapable en route.
 *
 * Tactile : n'importe où sur la fiche quand son contenu est tout en haut. Souris : la petite barre du haut.
 * La fermeture passe par le voile (son onMouseDown = onClose), comme un toucher à côté de la fiche.
 */
import { animateSpring, project, rubberband, velocityOf, type SpringHandle } from './spring'

const SHEETS = '.sheet, .modal'
const BACKDROPS = '.sheet-backdrop, .modal-backdrop'
const IGNORE = 'input, textarea, select, [data-no-drag], .swipe-row, .drag-handle, .evo-chart, [contenteditable]'

type Drag = {
  sheet: HTMLElement; backdrop: HTMLElement; id: number
  startX: number; startY: number; base: number; height: number
  decided: 'drag' | 'no' | null; y: number
  samples: { p: number; t: number }[]
  overlay: [number, number, number, number] | null
}
let drag: Drag | null = null
/** Ressort en cours par fiche : on peut l'arrêter si le doigt la rattrape. */
const springs = new WeakMap<HTMLElement, SpringHandle>()

/** Position actuelle (même en pleine transition) : permet de rattraper une fiche qui bouge. */
const currentY = (el: HTMLElement) => { const t = getComputedStyle(el).transform; return t && t !== 'none' ? new DOMMatrix(t).m42 : 0 }
const parseColor = (c: string): Drag['overlay'] => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = '1'] = m[1].split(/[ ,/]+/).filter(Boolean); return [+r, +g, +b, +a] }

function setOverlay(d: Drag, progress: number, transition = 'none') {
  if (!d.overlay) return
  const [r, g, b, a] = d.overlay
  d.backdrop.style.transition = transition
  d.backdrop.style.backgroundColor = `rgba(${r}, ${g}, ${b}, ${Math.max(0, a * (1 - progress))})`
}
function place(d: Drag, y: number) {
  d.y = y
  d.sheet.style.transition = 'none'
  d.sheet.style.transform = y ? `translateY(${y}px)` : ''
  setOverlay(d, Math.max(0, y) / d.height)
}
function clear(sheet: HTMLElement, backdrop: HTMLElement) {
  sheet.style.transition = ''; sheet.style.transform = ''; backdrop.style.transition = ''; backdrop.style.backgroundColor = ''
}

function begin(target: EventTarget | null, x: number, y: number, id: number, fromHandleOnly: boolean): boolean {
  const el = target as Element | null
  const sheet = el?.closest?.(SHEETS) as HTMLElement | null
  const backdrop = sheet?.parentElement
  if (!sheet || !backdrop?.matches(BACKDROPS)) return false
  // La fenêtre « modal » n'est une fiche du bas que sur téléphone.
  if (sheet.matches('.modal') && !window.matchMedia('(max-width: 760px)').matches) return false
  if (fromHandleOnly && !el!.closest('.sheet-handle, .sheet-grabber, .modal-head, .sheet-head')) return false
  if (el!.closest(IGNORE)) return false
  // Contenu défilé (la fiche ou une zone intérieure) : le geste sert à défiler, pas à fermer.
  for (let n: Element | null = el; n && n !== backdrop; n = n.parentElement) if (n.scrollTop > 0) return false
  const running = springs.get(sheet)
  const base = running ? running.stop().value : currentY(sheet)
  springs.delete(sheet)
  drag = { sheet, backdrop, id, startX: x, startY: y, base, height: sheet.getBoundingClientRect().height || 1, decided: base ? 'drag' : null, y: base, samples: [{ p: y, t: performance.now() }], overlay: parseColor(getComputedStyle(backdrop).backgroundColor) }
  // Rattrapée en plein mouvement : elle s'arrête sous le doigt.
  if (base) place(drag, base)
  return true
}

/** Renvoie true quand le geste est à nous (il faut alors bloquer le défilement natif). */
function track(x: number, y: number): boolean {
  const d = drag
  if (!d || d.decided === 'no') return false
  const dx = x - d.startX, dy = y - d.startY
  if (!d.decided) {
    if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return false
    d.decided = dy > 0 && Math.abs(dy) > Math.abs(dx) ? 'drag' : 'no'
    if (d.decided === 'no') { drag = null; return false }
  }
  const raw = d.base + dy
  place(d, raw >= 0 ? raw : -rubberband(-raw, d.height)) // au-delà du haut : résistance progressive
  d.samples.push({ p: y, t: performance.now() }); if (d.samples.length > 8) d.samples.shift()
  return true
}

function release() {
  const d = drag
  drag = null
  if (!d || d.decided !== 'drag') return
  const velocity = velocityOf(d.samples) // px/ms, positif = vers le bas
  // Là où la fiche finirait sa course avec cet élan : on ferme si ce point est plus près du bas que du haut.
  const projected = d.y + project(velocity)
  // (seuil plafonné : sur une grande fiche, pas besoin de la projeter jusqu'à la moitié de l'écran)
  const dismiss = d.y > 12 && projected > Math.min(d.height / 2, 280)
  const sheet = d.sheet, backdrop = d.backdrop
  if (dismiss) {
    const close = () => { if (backdrop.isConnected) { backdrop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.setTimeout(() => { if (sheet.isConnected) clear(sheet, backdrop) }, 50) } }
    let closed = false
    const finish = () => { if (closed) return; closed = true; springs.get(sheet)?.stop(); springs.delete(sheet); close() }
    // Dès qu'elle a quitté l'écran, on ferme (inutile d'attendre la fin du ressort).
    springs.set(sheet, animateSpring({ from: d.y, to: d.height + 24, velocity, dampingRatio: 1, response: 0.3, onUpdate: y => { place(d, y); if (y >= d.height) finish() }, onDone: finish }))
    return
  }
  // Retour en place, avec un léger rebond seulement si on l'a relancée d'un coup de doigt.
  springs.set(sheet, animateSpring({ from: d.y, to: 0, velocity, dampingRatio: Math.abs(velocity) > 0.3 ? 0.8 : 1, response: 0.3, onUpdate: y => place(d, y), onDone: () => { springs.delete(sheet); clear(sheet, backdrop) } }))
}

export function installSheetGesture() {
  if (typeof document === 'undefined') return
  // Tactile (iPhone) : évènements touch pour pouvoir empêcher le défilement natif pendant le geste.
  document.addEventListener('touchstart', e => { if (e.touches.length === 1) begin(e.target, e.touches[0].clientX, e.touches[0].clientY, -1, false); else drag = null }, { passive: true })
  document.addEventListener('touchmove', e => { if (drag && drag.id === -1 && track(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault() }, { passive: false })
  document.addEventListener('touchend', () => { if (drag?.id === -1) release() })
  document.addEventListener('touchcancel', () => { if (drag?.id === -1) release() })
  // Souris (ordinateur) : on attrape la barre ou l'en-tête de la fiche.
  document.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) begin(e.target, e.clientX, e.clientY, e.pointerId, true) })
  document.addEventListener('pointermove', e => { if (drag && drag.id === e.pointerId && e.pointerType === 'mouse' && track(e.clientX, e.clientY)) e.preventDefault() })
  document.addEventListener('pointerup', e => { if (drag && drag.id === e.pointerId) release() })
  document.addEventListener('pointercancel', e => { if (drag && drag.id === e.pointerId) release() })
}
