import assert from 'node:assert/strict'
import { build } from 'esbuild'

// Teste le véritable moteur TypeScript, sans ajouter de dépendance de test.
const bundle = await build({
  entryPoints: ['src/xpEngine.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
  logLevel: 'silent',
})
const url = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
const { awardXp, penalizeXp, skillProgress, domainProgress, isValidXpLedger, awardCompletedGoals, totalXpForLevel, progressFromEvents, rankFor, nextRank, xpForDifficulty, playerProgress, xpOnDay } = await import(url)
const skill = 'consistency'
let ledger = awardXp(undefined, 'habit:h1:2026-11-01', 'habit', [skill], 10)
assert.equal(ledger.events.length, 1)
ledger = awardXp(ledger, 'habit:h1:2026-11-01', 'habit', [skill], 10)
assert.equal(ledger.events.length, 1, 'recocher ne doit pas redonner des XP')
ledger = penalizeXp(ledger, 'missed-habit:h1:2026-11-02', [skill], -5)
assert.equal(ledger.events.length, 2)
ledger = penalizeXp(ledger, 'missed-habit:h1:2026-11-02', [skill], -5)
assert.equal(ledger.events.length, 2, 'une pénalité ne doit être appliquée qu’une fois')
assert.ok(isValidXpLedger(ledger))
assert.equal(skillProgress(ledger, skill).xp, 5)
ledger = awardXp(ledger, 'goal:g1', 'goal', [skill], 100)
assert.equal(skillProgress(ledger, skill).level, 2)
ledger = penalizeXp(ledger, 'late-task:t1:2026-11-03', [skill], -5)
assert.equal(skillProgress(ledger, skill).level, 2, 'un niveau acquis ne peut pas être perdu')
assert.equal(skillProgress(ledger, skill).xp, 100)
assert.equal(domainProgress(ledger, 'discipline').level >= 1, true)
assert.equal(isValidXpLedger({ events: [{ ...ledger.events[0], amountPerSkill: -5 }] }), false)
const previousGoal={id:'g-test',skillIds:['consistency','organization'],difficulty:'ambitious',history:[],percent:80}
const editedTarget={...previousGoal,percent:100}
assert.equal(awardCompletedGoals(undefined,[previousGoal],[editedTarget],g=>g.percent),undefined,
  'changing a target must not award XP')
const completedGoal={...previousGoal,history:[{at:'2026-11-03'}],percent:100}
const goalLedger=awardCompletedGoals(undefined,[previousGoal],[completedGoal],g=>g.percent)
assert.equal(goalLedger.events.length,1)
assert.equal(goalLedger.events[0].amountPerSkill,300)
assert.deepEqual(goalLedger.events[0].skillIds,['consistency','organization'])
assert.equal(domainProgress(goalLedger,'discipline').xp,200,'domain xp = moyenne de ses compétences (600 / 3)')
assert.equal(domainProgress(goalLedger,'discipline').level,1,'niveaux 4, 4 et 1 : moyenne 3, il faut 5 niveaux de plus pour le niveau 2')
assert.equal(domainProgress(undefined,'discipline').level,1)
assert.equal(domainProgress(penalizeXp(goalLedger,'late-task:x:2026-11-04',['consistency'],-5),'discipline').level,1,'une pénalité ne fait pas baisser le niveau du domaine')
const bigLedger=awardXp(awardXp(awardXp(undefined,'big:1','task',['consistency'],totalXpForLevel(11)),'big:2','task',['organization'],totalXpForLevel(11)),'big:3','task',['focus'],totalXpForLevel(11))
assert.equal(domainProgress(bigLedger,'discipline').level,3,'compétences au niveau 11 : domaine niveau 3')
assert.equal(domainProgress(penalizeXp(bigLedger,'late-task:y:2026-11-04',['focus'],-5),'discipline').level,3,'pénalité : le domaine garde son niveau')
const midLedger=awardXp(undefined,'mid:1','task',['consistency','organization','focus'],totalXpForLevel(51))
assert.equal(domainProgress(midLedger,'discipline').level,11,'compétences au niveau 51 : domaine niveau 11')
assert.equal(awardCompletedGoals(goalLedger,[previousGoal],[completedGoal],g=>g.percent).events.length,1,
  'goal XP must not be awarded twice')
// Courbe RPG : 50, 75, 100… XP par niveau
assert.equal(totalXpForLevel(1), 0)
assert.equal(totalXpForLevel(2), 50)
assert.equal(totalXpForLevel(3), 125)
assert.equal(totalXpForLevel(10), 1350)
assert.equal(progressFromEvents([{ amountPerSkill: 49 }]).level, 1)
assert.equal(progressFromEvents([{ amountPerSkill: 50 }]).level, 2)
assert.deepEqual(progressFromEvents([{ amountPerSkill: 130 }]), { xp: 130, level: 3, current: 5, required: 100 })
assert.equal(progressFromEvents([{ amountPerSkill: 130 }, { amountPerSkill: -5 }, { amountPerSkill: -5 }]).xp, 125, 'plancher du niveau 3')
// Rangs
assert.equal(rankFor(4), null)
assert.equal(rankFor(5), 'Apprenti')
assert.equal(rankFor(19), 'Initié')
assert.equal(rankFor(20), 'Confirmé')
assert.equal(rankFor(40), 'Maître')
assert.equal(rankFor(75), 'Légende')
assert.equal(nextRank(12).name, 'Confirmé')
// Difficultés
assert.equal(xpForDifficulty('facile'), 5)
assert.equal(xpForDifficulty(undefined), 10)
assert.equal(xpForDifficulty('epique'), 40)
// Niveau du personnage : toute l'XP, une action à 2 compétences compte double ; XP du jour pénalités déduites
const player = { events: [
  { key: 'a', source: 'habit', at: '2026-11-01T09:00:00.000Z', skillIds: ['reading', 'consistency'], amountPerSkill: 20 },
  { key: 'b', source: 'task', at: '2026-11-02T09:00:00.000Z', skillIds: ['finance'], amountPerSkill: 15 },
  { key: 'c', source: 'penalty', at: '2026-11-02T20:00:00.000Z', skillIds: ['finance'], amountPerSkill: -5 },
] }
assert.deepEqual(playerProgress(player), { xp: 50, level: 2, current: 0, required: 75 })
assert.deepEqual(playerProgress(undefined), { xp: 0, level: 1, current: 0, required: 50 })
assert.equal(xpOnDay(player, '2026-11-02', iso => iso.slice(0, 10)), 10)
assert.equal(xpOnDay(player, '2026-11-03', iso => iso.slice(0, 10)), 0)
console.log('Tests XP réussis : gains, doublons, pénalités, protection des niveaux et validation.')
