import campaigns from './policy-campaign-v2.6.json';

export const TASK_PLAN_VERSION = '2.6';
export const TASK_STORAGE_KEY = 'texas-climate-policy.task-plan.v2.6';
export const TEAM_ROSTER = [
  'David Levesque (Fellow Lead)',
  'Climate Cabinet Policy Team',
  'Coalition & Partner Lead',
  'Data & Web Modeling',
  'Comms & Press',
] as const;
export const TASK_CHANNELS = ['Digital Tool', 'Email Campaign', 'Webinar / Briefing', 'In-Person / Agency'] as const;
export const TASK_STATUSES = ['Not Started', 'In Progress', 'Blocked', 'Done'] as const;
export const TASK_PRIORITIES = ['High', 'Medium', 'Low'] as const;

export type TaskChannel = (typeof TASK_CHANNELS)[number];
export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskPriority = (typeof TASK_PRIORITIES)[number];

export interface TaskChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface PolicyTask {
  id: string;
  initiativeId: number;
  title: string;
  description: string;
  channel: TaskChannel;
  startDate: string;
  endDate: string;
  assignee: string;
  status: TaskStatus;
  progress: number;
  priority: TaskPriority;
  notes: string;
  checklist: TaskChecklistItem[];
}

export interface TaskPlan {
  version: typeof TASK_PLAN_VERSION;
  exportedAt?: string;
  tasks: PolicyTask[];
  customAssignees: string[];
}

const STEP_DEFINITIONS = [
  { title: 'Step 1: Micro-Site / Calculator', detail: 'microSite', channel: 'Digital Tool', assignee: 'Data & Web Modeling', start: 0, end: 0.25 },
  { title: 'Step 2: Targeted Email Drip', detail: 'emailCampaign', channel: 'Email Campaign', assignee: 'Comms & Press', start: 0.15, end: 0.5 },
  { title: 'Step 3: Coalition Webinar', detail: 'webinar', channel: 'Webinar / Briefing', assignee: 'Coalition & Partner Lead', start: 0.4, end: 0.75 },
  { title: 'Step 4: PUCT / In-Person Action', detail: 'agencyAction', channel: 'In-Person / Agency', assignee: 'Climate Cabinet Policy Team', start: 0.7, end: 1 },
] as const;

const FRONT_LOADED_TRACKS = new Set([2, 3, 4, 6]);
const HIGH_PRIORITY_TRACKS = new Set([1, 2, 3, 4, 6, 11, 15]);
const DAY_MS = 86_400_000;

export function isoDayOffset(date: string) {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse('2027-01-01T00:00:00Z')) / DAY_MS);
}

export function daysBetween(startDate: string, endDate: string) {
  return Math.round((Date.parse(`${endDate}T00:00:00Z`) - Date.parse(`${startDate}T00:00:00Z`)) / DAY_MS);
}

function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

function validIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^2027-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function normalizeTask(task: PolicyTask): PolicyTask {
  const progress = Math.min(100, Math.max(0, Math.round(task.progress)));
  let status = task.status;
  if (status === 'Done' || progress === 100) status = 'Done';
  return {
    ...task,
    title: task.title.trim(),
    assignee: task.assignee.trim(),
    endDate: task.endDate < task.startDate ? task.startDate : task.endDate,
    progress: status === 'Done' ? 100 : progress,
    status,
    notes: task.notes ?? '',
    checklist: task.checklist ?? [],
  };
}

export function applyTaskPatch(task: PolicyTask, patch: Partial<PolicyTask>): PolicyTask {
  const next = { ...task, ...patch };
  if (patch.status && patch.status !== 'Done' && task.status === 'Done' && patch.progress === undefined) {
    next.progress = patch.status === 'Not Started' ? 0 : 95;
  }
  if (patch.progress !== undefined && patch.progress < 100 && task.status === 'Done' && patch.status === undefined) {
    next.status = patch.progress === 0 ? 'Not Started' : 'In Progress';
  }
  return normalizeTask(next);
}

export function buildDefaultTasks(): PolicyTask[] {
  return campaigns.flatMap((campaign) => {
    const span = daysBetween(campaign.startDate, campaign.endDate);
    return STEP_DEFINITIONS.map((step, index) => {
      const startOffset = Math.floor(span * step.start);
      const endOffset = Math.max(startOffset, Math.round(span * step.end));
      const inProgress = FRONT_LOADED_TRACKS.has(campaign.track) && index === 0;
      return normalizeTask({
        id: `track-${campaign.track}-step-${index + 1}`,
        initiativeId: campaign.initiativeId,
        title: step.title,
        description: campaign[step.detail],
        channel: step.channel,
        startDate: addDays(campaign.startDate, startOffset),
        endDate: addDays(campaign.startDate, endOffset),
        assignee: campaign.track === 1 && index === 3 ? TEAM_ROSTER[0] : step.assignee,
        status: inProgress ? 'In Progress' : 'Not Started',
        progress: inProgress ? 20 : 0,
        priority: HIGH_PRIORITY_TRACKS.has(campaign.track) ? 'High' : 'Medium',
        notes: '',
        checklist: [],
      });
    });
  });
}

export function getTaskKpis(tasks: PolicyTask[], today: string) {
  const overdue = tasks.filter((task) => task.status !== 'Done' && task.endDate < today).length;
  const critical = tasks.filter((task) => {
    if (task.status === 'Done' || task.priority !== 'High' || task.endDate < today) return false;
    const untilDue = daysBetween(today, task.endDate);
    return untilDue <= 30;
  }).length;
  return {
    total: tasks.length,
    inProgress: tasks.filter((task) => task.status === 'In Progress').length,
    completed: tasks.filter((task) => task.status === 'Done').length,
    overdue,
    critical,
  };
}

export function createCustomTask(initiativeId = campaigns[0].initiativeId): PolicyTask {
  const id = globalThis.crypto?.randomUUID?.() ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return {
    id,
    initiativeId,
    title: 'New tactical task',
    description: '',
    channel: 'Digital Tool',
    startDate: '2027-01-04',
    endDate: '2027-01-15',
    assignee: TEAM_ROSTER[0],
    status: 'Not Started',
    progress: 0,
    priority: 'Medium',
    notes: '',
    checklist: [],
  };
}

export function serializeTaskPlan(tasks: PolicyTask[], customAssignees: string[]) {
  return JSON.stringify({
    version: TASK_PLAN_VERSION,
    exportedAt: new Date().toISOString(),
    tasks,
    customAssignees,
  } satisfies TaskPlan, null, 2);
}

export function parseTaskPlan(input: unknown): TaskPlan {
  if (!input || typeof input !== 'object') throw new Error('The selected file does not contain a task plan.');
  const candidate = input as Partial<TaskPlan>;
  if (candidate.version !== TASK_PLAN_VERSION) throw new Error('This plan must use the v2.6 task-plan format.');
  if (!Array.isArray(candidate.tasks)) throw new Error('The task plan is missing its task list.');
  const ids = new Set<string>();
  const validInitiativeIds = new Set(campaigns.map((campaign) => campaign.initiativeId));
  const tasks = candidate.tasks.map((raw, index): PolicyTask => {
    if (!raw || typeof raw !== 'object') throw new Error(`Task ${index + 1} is not a valid task record.`);
    const task = raw as PolicyTask;
    if (!task.id || typeof task.id !== 'string' || ids.has(task.id)) throw new Error(`Task ${index + 1} has a missing or duplicate ID.`);
    ids.add(task.id);
    if (!validInitiativeIds.has(task.initiativeId)) throw new Error(`Task ${index + 1} is not linked to one of the 17 initiatives.`);
    if (!task.title?.trim() || !task.assignee?.trim()) throw new Error(`Task ${index + 1} needs a title and assignee.`);
    if (!validIsoDate(task.startDate) || !validIsoDate(task.endDate)) throw new Error(`Task ${index + 1} needs valid 2027 dates.`);
    if (task.endDate < task.startDate) throw new Error(`Task ${index + 1} ends before it starts.`);
    if (!TASK_CHANNELS.includes(task.channel) || !TASK_STATUSES.includes(task.status) || !TASK_PRIORITIES.includes(task.priority)) {
      throw new Error(`Task ${index + 1} has an unsupported channel, status, or priority.`);
    }
    if (!Number.isFinite(task.progress) || task.progress < 0 || task.progress > 100) throw new Error(`Task ${index + 1} has invalid progress.`);
    if (task.notes != null && typeof task.notes !== 'string') throw new Error(`Task ${index + 1} has invalid notes.`);
    if (task.checklist != null && (!Array.isArray(task.checklist) || task.checklist.some((item) => !item || typeof item.text !== 'string' || typeof item.done !== 'boolean'))) {
      throw new Error(`Task ${index + 1} has an invalid checklist.`);
    }
    return normalizeTask({ ...task, description: task.description ?? '', notes: task.notes ?? '', checklist: task.checklist ?? [] });
  });
  const customAssignees = Array.isArray(candidate.customAssignees)
    ? [...new Set(candidate.customAssignees.filter((name): name is string => typeof name === 'string' && Boolean(name.trim()) && !TEAM_ROSTER.includes(name as (typeof TEAM_ROSTER)[number])))]
    : [];
  return { version: TASK_PLAN_VERSION, exportedAt: candidate.exportedAt, tasks, customAssignees };
}

export function getCampaignForTask(task: PolicyTask) {
  return campaigns.find((campaign) => campaign.initiativeId === task.initiativeId);
}

export { campaigns };
