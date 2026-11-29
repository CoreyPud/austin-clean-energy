import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTaskPatch,
  buildDefaultTasks,
  createCustomTask,
  getTaskKpis,
  normalizeTask,
  parseTaskPlan,
  serializeTaskPlan,
  TEAM_ROSTER,
  type PolicyTask,
} from './policy-tasks';

const tasks = buildDefaultTasks();

test('the v2.6 baseline contains four tasks for each of 17 initiatives', () => {
  assert.equal(tasks.length, 68);
  assert.equal(new Set(tasks.map((task) => task.initiativeId)).size, 17);
  for (const initiativeId of new Set(tasks.map((task) => task.initiativeId))) {
    assert.equal(tasks.filter((task) => task.initiativeId === initiativeId).length, 4);
  }
  assert.equal(new Set(tasks.map((task) => task.id)).size, 68);
});

test('seeded tasks use the four requested channels and stay inside their campaign sprints', () => {
  const titles = ['Step 1: Micro-Site / Calculator', 'Step 2: Targeted Email Drip', 'Step 3: Coalition Webinar', 'Step 4: PUCT / In-Person Action'];
  for (const initiativeId of new Set(tasks.map((task) => task.initiativeId))) {
    assert.deepEqual(tasks.filter((task) => task.initiativeId === initiativeId).map((task) => task.title), titles);
  }
  for (const task of tasks) {
    assert.match(task.startDate, /^2027-/);
    assert.match(task.endDate, /^2027-/);
    assert.ok(task.startDate <= task.endDate);
    assert.ok(task.description.length > 20);
  }
  assert.deepEqual([...new Set(tasks.map((task) => task.channel))].sort(), ['Digital Tool', 'Email Campaign', 'In-Person / Agency', 'Webinar / Briefing'].sort());
});

test('large-load, 765-kV, interconnection, and SECO work finishes by April 2027', () => {
  for (const initiativeId of [2, 16, 17, 4]) {
    const initiativeTasks = tasks.filter((task) => task.initiativeId === initiativeId);
    assert.ok(initiativeTasks.every((task) => task.startDate >= '2027-01-01' && task.endDate <= '2027-04-30'));
    assert.equal(initiativeTasks[0].status, 'In Progress');
  }
});

test('done status and 100% progress remain consistent', () => {
  const task = { ...tasks[0], progress: 40, status: 'In Progress' } as PolicyTask;
  assert.equal(normalizeTask({ ...task, status: 'Done' }).progress, 100);
  assert.equal(normalizeTask({ ...task, progress: 100 }).status, 'Done');
  assert.equal(normalizeTask({ ...task, status: 'Done', progress: 55 }).status, 'Done');
  assert.equal(normalizeTask({ ...task, startDate: '2027-02-10', endDate: '2027-02-01' }).endDate, '2027-02-10');
});

test('completed tasks can be reopened or moved back with the progress slider', () => {
  const done = { ...tasks[0], status: 'Done', progress: 100 } as PolicyTask;
  const reopened = applyTaskPatch(done, { status: 'Not Started' });
  assert.equal(reopened.status, 'Not Started');
  assert.equal(reopened.progress, 0);
  const adjusted = applyTaskPatch(done, { progress: 55 });
  assert.equal(adjusted.status, 'In Progress');
  assert.equal(adjusted.progress, 55);
});

test('overdue and critical-deadline counts exclude completed work', () => {
  const sample: PolicyTask[] = [
    { ...tasks[0], id: 'a', status: 'In Progress', endDate: '2027-01-10', priority: 'High' },
    { ...tasks[1], id: 'b', status: 'Not Started', endDate: '2027-01-20', priority: 'High' },
    { ...tasks[2], id: 'c', status: 'Done', progress: 100, endDate: '2027-01-10', priority: 'High' },
    { ...tasks[3], id: 'd', status: 'In Progress', endDate: '2027-03-01', priority: 'Low' },
  ];
  assert.deepEqual(getTaskKpis(sample, '2027-01-15'), { total: 4, inProgress: 2, completed: 1, overdue: 1, critical: 1 });
});

test('JSON round-trip preserves edits, notes, checklists, and custom team members', () => {
  const custom = { ...tasks[0], notes: 'Call the agency liaison.', checklist: [{ id: 'check-1', text: 'Send briefing', done: true }] };
  const plan = parseTaskPlan(JSON.parse(serializeTaskPlan([custom], ['organizer@example.org'])));
  assert.equal(plan.tasks[0].notes, 'Call the agency liaison.');
  assert.deepEqual(plan.tasks[0].checklist, custom.checklist);
  assert.deepEqual(plan.customAssignees, ['organizer@example.org']);
});

test('plan import rejects duplicate IDs, invalid dates, and unsupported statuses', () => {
  const base = JSON.parse(serializeTaskPlan([tasks[0]], []));
  assert.throws(() => parseTaskPlan({ ...base, tasks: [tasks[0], tasks[0]] }), /duplicate ID/);
  assert.throws(() => parseTaskPlan({ ...base, tasks: [{ ...tasks[0], startDate: '2026-12-31' }] }), /valid 2027 dates/);
  assert.throws(() => parseTaskPlan({ ...base, tasks: [{ ...tasks[0], status: 'Almost' }] }), /unsupported/);
});

test('custom tasks start with a roster owner and a unique ID', () => {
  const first = createCustomTask(1);
  const second = createCustomTask(1);
  assert.equal(first.assignee, TEAM_ROSTER[0]);
  assert.notEqual(first.id, second.id);
  assert.equal(first.initiativeId, 1);
});
