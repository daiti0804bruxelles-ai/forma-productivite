/**
 * Glisser vers le bas pour fermer, sur toutes les fiches du bas (.sheet, et .modal sur téléphone).
 *
 * Deux phases :
 * - doigt posé : la fiche suit le doigt 1:1 (transform écrit directement, aucun rendu React, aucune transition) ;
 *   le voile derrière s'éclaircit au même rythme (une seule source : la distance glissée) ;
 *   vers le haut, résistance élastique au lieu d'un arrêt sec.
 * - doigt levé : fermeture si on a glissé assez loin OU vite (petit coup de doigt), sinon retour rapide.
 *   On finit avec une transition CSS (courbe des fiches iOS) : interrompable, on peut rattraper la fiche en route.
 *
 * Tactile : n'importe où sur la fiche quand son contenu est tout en haut. Souris : la petite barre du haut.
 * La fermeture passe par le voile (son onMouseDown = onClose), comme un toucher à côté de la fiche.
 */
const SHEETS = '.sheet, .modal'
const BACKDROPS = '.sheet-backdrop, .modal-backdrop'
const IGNORE = 'input, textarea, select, [data-no-drag], .swipe-row, .drag-handle, .evo-chart, [contenteditable]'
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)'
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

type Drag = {
  sheet: HTMLElement; backdrop: HTMLElement; id: number
  startX: number; startY: number; base: number; height: number
  decided: 'drag' | 'no' | null; y: number
  samples: { y: number; t: number }[]
  overlay: [number, number, number, number] | null
}
let drag: Drag | null = null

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
  const base = currentY(sheet)
  drag = { sheet, backdrop, id, startX: x, startY: y, base, height: sheet.getBoundingClientRect().height || 1, decided: base ? 'drag' : null, y: base, samples: [{ y, t: performance.now() }], overlay: parseColor(getComputedStyle(backdrop).backgroundColor) }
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
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return false
    d.decided = dy > 0 && Math.abs(dy) > Math.abs(dx) ? 'drag' : 'no'
    if (d.decided === 'no') { drag = null; return false }
  }
  const raw = d.base + dy
  place(d, raw >= 0 ? raw : raw * 0.2) // au-delà du haut : résistance
  d.samples.push({ y, t: performance.now() }); if (d.samples.length > 6) d.samples.shift()
  return true
}

function release() {
  const d = drag
  drag = null
  if (!d || d.decided !== 'drag') return
  const first = d.samples[0], last = d.samples[d.samples.length - 1]
  const velocity = last.t > first.t ? (last.y - first.y) / (last.t - first.t) : 0 // px/ms, positif = vers le bas
  const dismiss = d.y > d.height * 0.35 || (velocity > 0.45 && d.y > 12)
  if (dismiss) {
    const close = () => { if (d.backdrop.isConnected) { d.backdrop.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.setTimeout(() => { if (d.sheet.isConnected) clear(d.sheet, d.backdrop) }, 50) } }
    if (reduced()) { close(); return }
    // Elle part à la vitesse du doigt : plus le geste est rapide, plus la sortie est courte.
    const ms = Math.round(Math.max(160, Math.min(320, (d.height - d.y) / Math.max(velocity, 1.2))))
    d.sheet.style.transition = `transform ${ms}ms ${EASE}`
    d.sheet.style.transform = `translateY(${d.height + 24}px)`
    setOverlay(d, 1, `background-color ${ms}ms ${EASE}`)
    window.setTimeout(close, ms)
    return
  }
  // Pas assez loin : retour rapide.
  d.sheet.style.transition = reduced() ? 'none' : `transform 300ms ${EASE}`
  d.sheet.style.transform = ''
  setOverlay(d, 0, reduced() ? '' : `background-color 300ms ${EASE}`)
  const sheet = d.sheet, backdrop = d.backdrop
  window.setTimeout(() => { if (!drag || drag.sheet !== sheet) clear(sheet, backdrop) }, 320)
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
