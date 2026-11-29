import assert from 'node:assert/strict'
import { build } from 'esbuild'

// Tâches mensuelles (vrai code TypeScript) : dates, report du mois suivant, retard, XP par occurrence, ajout rapide.
const load = async entry => {
  const bundle = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false, logLevel: 'silent' })
  return import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64'))
}
const { nextMonthly, nextMonthlyAfter, occursMonthly, dayInMonth, taskXpKey, monthDayFor, validMonthDay } = await load('src/monthly.ts')
const { rollOverTasks, eventOccursOn } = await load('src/xpSchedule.ts')
const { dueReminders } = await load('supabase/functions/notifications/reminders.ts')
const { summarize } = await load('supabase/functions/widget/summary.ts')
const { parseQuickText } = await load('src/quickParse.ts')

// Dates
assert.equal(nextMonthly(1, '2026-11-29'), '2026-12-01')
assert.equal(nextMonthly(-1, '2026-11-29'), '2026-11-30')
assert.equal(nextMonthly(-1, '2026-11-30'), '2026-11-30', 'le jour même compte')
assert.equal(nextMonthly(-1, '2027-02-01'), '2027-02-28')
assert.equal(nextMonthly(-1, '2028-02-01'), '2028-02-29', 'année bissextile')
assert.equal(nextMonthly(31, '2026-11-02'), '2026-11-30', 'le 31 devient le dernier jour d’un mois de 30 jours')
assert.equal(dayInMonth(2026, 11, 1), '2026-12-01')
assert.equal(nextMonthly(1, '2026-12-15'), '2027-01-01', 'changement d’année')
assert.equal(nextMonthlyAfter(-1, '2026-11-30'), '2026-12-31')
assert.equal(nextMonthlyAfter(1, '2026-12-01'), '2027-01-01')
assert.equal(occursMonthly(-1, '2026-11-30'), true); assert.equal(occursMonthly(-1, '2026-11-29'), false); assert.equal(occursMonthly(1, '2026-12-01'), true)
assert.equal(monthDayFor('2026-11-30', -1), -1); assert.equal(monthDayFor('2026-11-30', 1), 30); assert.equal(monthDayFor('2026-12-15', 1), 15)
assert.ok(validMonthDay(undefined) && validMonthDay(-1) && validMonthDay(31)); assert.ok(!validMonthDay(0) && !validMonthDay(32) && !validMonthDay('1') && !validMonthDay(1.5))
assert.equal(taskXpKey({ id: 'a', date: '2026-12-03', monthDay: 1, dueDate: '2026-12-01' }), 'task:a:2026-12-01', 'XP par occurrence, même faite en retard')
assert.equal(taskXpKey({ id: 'a', date: '2026-12-01' }), 'task:a', 'tâche simple inchangée')

const skillIds = ['consistency']
// Faite le jour prévu : revient le mois suivant, décochée, sous-tâches aussi, sans pénalité.
const done = rollOverTasks({ habits: [], completedHabits: {}, lastPenaltyCheckDate: '2026-11-30',
  tasks: [{ id: 'loyer', date: '2026-11-30', done: true, monthDay: -1, skillIds, subtasks: [{ id: 's', title: 'Virement', done: true }] }] }, '2026-12-01')
assert.equal(done.tasks.length, 1, 'une tâche mensuelle faite ne disparaît pas')
assert.deepEqual([done.tasks[0].date, done.tasks[0].done, done.tasks[0].subtasks[0].done], ['2026-12-31', false, false])
assert.equal(done.xpLedger?.events.length ?? 0, 0)
// Pas encore la date : rien ne bouge.
const future = { habits: [], completedHabits: {}, lastPenaltyCheckDate: '2026-11-29', tasks: [{ id: 'f', date: '2026-12-01', done: false, monthDay: 1, skillIds }] }
assert.equal(rollOverTasks(future, '2026-11-30').tasks[0].date, '2026-12-01')
// Oubliée : passe en retard (pénalité comme une tâche), puis faite en retard → revient le 1er du mois suivant.
let late = rollOverTasks({ habits: [], completedHabits: {}, lastPenaltyCheckDate: '2026-12-01', tasks: [{ id: 'f', date: '2026-12-01', done: false, monthDay: 1, skillIds }] }, '2026-12-03')
assert.deepEqual([late.tasks[0].date, late.tasks[0].dueDate], ['2026-12-03', '2026-12-01'])
assert.equal(late.xpLedger.events.filter(e => e.key.startsWith('late-task:f')).length, 2)
late = { ...late, tasks: late.tasks.map(t => ({ ...t, done: true })) }
const after = rollOverTasks(late, '2026-12-04')
assert.deepEqual([after.tasks[0].date, after.tasks[0].done, 'dueDate' in after.tasks[0]], ['2027-01-01', false, false])
assert.equal(rollOverTasks(after, '2026-12-04'), after, 'idempotent')
// Très longtemps sans ouvrir l'app : la prochaine date n'est jamais dans le passé.
const away = rollOverTasks({ habits: [], completedHabits: {}, lastPenaltyCheckDate: '2026-12-01', tasks: [{ id: 'g', date: '2026-08-01', dueDate: '2026-08-01', done: true, monthDay: 1 }] }, '2026-12-20')
assert.equal(away.tasks[0].date, '2027-01-01')

// Activités mensuelles (calendrier, pénalités, notifications, widget)
const rdv = { id: 'rdv', title: 'Point compta', date: '2026-11-30', time: '10:00', monthDay: -1, skillIds, createdOn: '2026-11-29' }
assert.deepEqual(['2026-11-30', '2026-12-31', '2027-02-28', '2026-12-30', '2026-11-29'].map(d => eventOccursOn(rdv, d)), [true, true, true, false, false])
assert.equal(eventOccursOn({ ...rdv, monthDay: 1, date: '2026-12-01' }, '2027-01-01'), true)
const missed = rollOverTasks({ habits: [], tasks: [], events: [rdv], completedHabits: {}, lastPenaltyCheckDate: '2026-12-30' }, '2027-01-01')
assert.deepEqual(missed.xpLedger.events.map(e => e.key), ['missed-event:rdv:2026-12-31'], 'oubliée le 31 décembre seulement')
assert.ok(dueReminders({ events: [rdv] }, '2026-12-31', '09:50').some(r => r.dedupeKey === 'event:rdv:2026-12-31'), 'notification avant l’activité mensuelle')
assert.equal(dueReminders({ events: [rdv] }, '2026-12-30', '09:50').length, 0)
assert.equal(summarize({ events: [rdv] }, '2026-12-31', '08:00').remaining[0]?.title, 'Point compta', 'widget')

// Ajout rapide
const p = t => parseQuickText(t, '2026-11-29')
let r = p('Payer le loyer le 1er de chaque mois'); assert.deepEqual([r.title, r.monthDay, r.date], ['Payer le loyer', 1, undefined])
r = p('Bilan chaque fin de mois'); assert.deepEqual([r.title, r.monthDay], ['Bilan', -1])
r = p('Facturer le dernier jour de chaque mois'); assert.deepEqual([r.title, r.monthDay], ['Facturer', -1])
r = p('Déclarer la TVA le 15 de chaque mois'); assert.deepEqual([r.title, r.monthDay], ['Déclarer la TVA', 15])
r = p('Payer Netflix tous les mois le 5'); assert.deepEqual([r.title, r.monthDay], ['Payer Netflix', 5])
r = p('Compta tous les 1er du mois'); assert.deepEqual([r.title, r.monthDay], ['Compta', 1])
r = p('Faire le point chaque mois'); assert.deepEqual([r.title, r.monthDay], ['Faire le point', 29])
r = p('Payer le loyer le 1er'); assert.equal(r.monthDay, undefined, 'une date simple reste une date'); assert.equal(r.date, '2026-12-01')
r = p('Bilan de fin de mois'); assert.equal(r.monthDay, undefined, 'sans « chaque », pas de répétition')

console.log('Tests tâches et activités mensuelles réussis : 1er, dernier jour, jour précis, retard, mois suivant, notifications, widget, ajout rapide.')
