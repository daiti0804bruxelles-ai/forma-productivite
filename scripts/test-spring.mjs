import assert from 'node:assert/strict'
import { build } from 'esbuild'

// Moteur de ressort des gestes (vrai code TypeScript).
const bundle = await build({ entryPoints: ['src/spring.ts'], bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent' })
const { animateSpring, project, rubberband, velocityOf } = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
let clock = 0
globalThis.requestAnimationFrame = cb => setTimeout(() => cb(clock += 16.7), 0)
globalThis.cancelAnimationFrame = id => clearTimeout(id)

const run = opts => new Promise(res => { const seen = []; animateSpring({ ...opts, onUpdate: v => seen.push(v), onDone: () => res(seen) }) })
// Amorti (1) : arrive sans dépasser.
let seen = await run({ from: 0, to: 100, dampingRatio: 1, response: 0.3 })
assert.equal(seen.at(-1), 100); assert.ok(Math.max(...seen) <= 100.5, 'pas de dépassement')
// Léger rebond (0,8) : dépasse un peu puis revient.
seen = await run({ from: 0, to: 100, dampingRatio: 0.8, response: 0.3 })
assert.ok(Math.max(...seen) > 100.8 && Math.max(...seen) < 105, 'petit rebond (≈1,5 % avec 0,8) : ' + Math.max(...seen)); assert.equal(seen.at(-1), 100)
// La vitesse du doigt est reprise : le premier pas va déjà dans le sens du geste, même vers une cible derrière.
seen = await run({ from: 0, to: -100, velocity: 2, dampingRatio: 1, response: 0.3 })
assert.ok(seen[0] > 0, 'continue d’abord dans le sens du doigt'); assert.equal(seen.at(-1), -100)
// Interrompable : stop rend la position et la vitesse actuelles.
const h = animateSpring({ from: 0, to: 100, onUpdate: () => {} })
await new Promise(r => setTimeout(r, 30))
const live = h.stop(); assert.ok(live.value > 0 && live.value < 100 && live.velocity > 0)

assert.equal(Math.round(project(1)), 499, 'élan façon défilement iOS (0,998)')
assert.ok(rubberband(300, 336) < 300 * 0.55 && rubberband(10, 336) > 5, 'résistance progressive')
assert.equal(velocityOf([{ p: 0, t: 0 }, { p: 50, t: 50 }], 60), 1)
assert.equal(velocityOf([{ p: 0, t: 0 }, { p: 50, t: 50 }], 300), 0, 'doigt arrêté avant de lâcher : pas d’élan')
console.log('Tests ressorts réussis : amorti, rebond, vitesse reprise, interruption, élan, résistance.')
