import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CalendarClock, ChevronDown, ChevronRight, Download, Flag, Plus, Upload, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { executionPartnersData } from './PolicyDirectory';
import {
  buildDefaultTasks,
  campaigns,
  createCustomTask,
  getCampaignForTask,
  getTaskKpis,
  isoDayOffset,
  daysBetween,
  applyTaskPatch,
  parseTaskPlan,
  serializeTaskPlan,
  TASK_CHANNELS,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TASK_STORAGE_KEY,
  TEAM_ROSTER,
  type PolicyTask,
  type TaskStatus,
} from './policy-tasks';

const DAY_WIDTH = 4;
const TIMELINE_WIDTH = 365 * DAY_WIDTH;
const LEFT_PANE = 'md:sticky md:left-0 w-[310px] min-w-[310px] md:w-[460px] md:min-w-[460px]';
const MONTHS = Array.from({ length: 12 }, (_, month) => ({
  name: new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2027, month, 1))),
  days: new Date(Date.UTC(2027, month + 1, 0)).getUTCDate(),
}));
const MILESTONES = [
  { date: '2027-01-12', label: '90th Legislature Convenes' },
  { date: '2027-01-19', label: 'Statewide Inauguration · Day-1 Directives' },
  { date: '2027-01-29', label: 'Q1 PUCT Open Meeting' },
  { date: '2027-02-18', label: 'Q1 PUCT Open Meeting' },
  { date: '2027-03-12', label: '60-Day Bill Filing Deadline' },
  { date: '2027-05-31', label: 'Sine Die' },
  { date: '2027-12-31', label: 'Federal ITC / Section 48E Cliff' },
];

function initials(name: string) {
  const words = name.replace(/\([^)]*\)/g, '').trim().split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((word) => word[0]).join('').toUpperCase() || '?';
}

function timelineBackground() {
  return {
    width: TIMELINE_WIDTH,
    backgroundImage: 'repeating-linear-gradient(to right, hsl(var(--border)) 0, hsl(var(--border)) 1px, transparent 1px, transparent 28px)',
  };
}

function MilestoneLines() {
  return <>{MILESTONES.map((milestone) => <span key={milestone.date} className={`pointer-events-none absolute inset-y-0 border-l ${milestone.date === '2027-12-31' ? 'border-destructive/60' : 'border-accent/50'}`} style={{ left: isoDayOffset(milestone.date) * DAY_WIDTH }} />)}</>;
}

function barColor(task: PolicyTask, colorMode: 'status' | 'pillar') {
  if (colorMode === 'pillar') {
    const track = getCampaignForTask(task)?.track ?? 1;
    return [`bg-gantt-1 text-primary-foreground`, `bg-gantt-2 text-accent-foreground`, `bg-gantt-3 text-primary-foreground`, `bg-gantt-4 text-primary-foreground`, `bg-gantt-5 text-primary-foreground`][(track - 1) % 5];
  }
  if (task.status === 'Done') return 'bg-gantt-1 text-primary-foreground';
  if (task.status === 'In Progress') return 'bg-gantt-3 text-primary-foreground';
  if (task.status === 'Blocked') return 'bg-gantt-5 text-primary-foreground';
  return 'border border-border bg-muted text-foreground';
}

function readInitialPlan(): { tasks: PolicyTask[]; customAssignees: string[]; notice: string } {
  const fallback = { tasks: buildDefaultTasks(), customAssignees: [], notice: 'The supplied 68-task baseline is ready. Changes save in this browser.' };
  if (typeof window === 'undefined') return fallback;
  const stored = window.localStorage.getItem(TASK_STORAGE_KEY);
  if (!stored) return fallback;
  try {
    const plan = parseTaskPlan(JSON.parse(stored));
    return { tasks: plan.tasks, customAssignees: plan.customAssignees, notice: 'Restored your saved task plan from this browser.' };
  } catch {
    return { ...fallback, notice: 'The saved task plan could not be read, so the supplied 68-task baseline was restored.' };
  }
}

export function PolicyGantt() {
  const [initialPlan] = useState(readInitialPlan);
  const [tasks, setTasks] = useState<PolicyTask[]>(initialPlan.tasks);
  const [customAssignees, setCustomAssignees] = useState<string[]>(initialPlan.customAssignees);
  const [notice, setNotice] = useState(initialPlan.notice);
  const [pillarFilter, setPillarFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [channelFilter, setChannelFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [colorMode, setColorMode] = useState<'status' | 'pillar'>('status');
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [showMemberForm, setShowMemberForm] = useState(false);
  const [newMember, setNewMember] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const today = new Date().toISOString().slice(0, 10);
  const kpis = useMemo(() => getTaskKpis(tasks, today), [tasks, today]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TASK_STORAGE_KEY, serializeTaskPlan(tasks, customAssignees));
    } catch {
      setNotice('This browser could not save the latest task changes. Export a JSON backup before leaving.');
    }
  }, [tasks, customAssignees]);

  const allAssignees = useMemo(() => [...new Set([...TEAM_ROSTER, ...customAssignees, ...tasks.map((task) => task.assignee)])], [customAssignees, tasks]);
  const pillars = useMemo(() => [...new Set(campaigns.map((campaign) => campaign.policyPillar))].sort(), []);
  const visibleTasks = useMemo(() => tasks.filter((task) => {
    const campaign = getCampaignForTask(task);
    return (pillarFilter === 'All' || campaign?.policyPillar === pillarFilter)
      && (assigneeFilter === 'All' || task.assignee === assigneeFilter)
      && (channelFilter === 'All' || task.channel === channelFilter)
      && (statusFilter === 'All' || task.status === statusFilter);
  }), [tasks, pillarFilter, assigneeFilter, channelFilter, statusFilter]);
  const visibleGroups = useMemo(() => campaigns.map((campaign) => ({
    ...campaign,
    tasks: visibleTasks.filter((task) => task.initiativeId === campaign.initiativeId),
  })).filter((campaign) => campaign.tasks.length > 0), [visibleTasks]);
  const selectedTask = tasks.find((task) => task.id === selectedTaskId) ?? null;

  const updateTask = (id: string, patch: Partial<PolicyTask>) => {
    setTasks((current) => current.map((task) => task.id === id ? applyTaskPatch(task, patch) : task));
  };

  const addAssignee = (name: string) => {
    const clean = name.trim();
    if (!clean) return '';
    setCustomAssignees((current) => TEAM_ROSTER.includes(clean as (typeof TEAM_ROSTER)[number]) || current.includes(clean) ? current : [...current, clean]);
    return clean;
  };

  const addTask = () => {
    const task = createCustomTask(visibleGroups[0]?.initiativeId ?? campaigns[0].initiativeId);
    setTasks((current) => [...current, task]);
    setSelectedTaskId(task.id);
    setNotice('New task added. Edit its details; it is saved in this browser.');
  };

  const exportPlan = () => {
    const blob = new Blob([serializeTaskPlan(tasks, customAssignees)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'texas-climate-policy-2027-task-plan.json';
    anchor.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${tasks.length} tasks and ${customAssignees.length} custom team members.`);
  };

  const importPlan = async (file: File | undefined) => {
    if (!file) return;
    try {
      const plan = parseTaskPlan(JSON.parse(await file.text()));
      setTasks(plan.tasks);
      setCustomAssignees(plan.customAssignees);
      setSelectedTaskId(null);
      setNotice(`Imported ${plan.tasks.length} tasks. The plan is now saved in this browser.`);
    } catch (error) {
      setNotice(error instanceof Error ? `Import failed: ${error.message}` : 'Import failed. Choose a valid v2.6 task-plan JSON file.');
    }
  };

  return (
    <section aria-labelledby="gantt-heading" className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h2 id="gantt-heading" className="text-2xl font-bold">Gantt &amp; Task Manager</h2>
          <p className="mt-1 max-w-3xl text-sm text-muted-foreground">A working 2027 plan built from the supplied 17-initiative campaign playbook. Task edits stay in this browser; export JSON for backup or transfer.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={addTask}><Plus className="h-4 w-4" />New Task</Button>
          <Button variant="outline" onClick={exportPlan}><Download className="h-4 w-4" />Export Plan (JSON)</Button>
          <Button variant="outline" onClick={() => fileInputRef.current?.click()}><Upload className="h-4 w-4" />Import Plan (JSON)</Button>
          <input ref={fileInputRef} type="file" accept="application/json,.json" className="hidden" onChange={(event) => { void importPlan(event.target.files?.[0]); event.target.value = ''; }} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Total Tasks', kpis.total, `${visibleTasks.length} shown by current filters`],
          ['In Progress', kpis.inProgress, 'Active execution work'],
          ['Completed', kpis.completed, 'Tasks marked Done'],
        ].map(([label, value, detail]) => (
          <div key={label} className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-bold">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          </div>
        ))}
        <div className="rounded-xl border border-accent/40 bg-card p-4 shadow-sm">
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground"><AlertTriangle className="h-4 w-4 text-accent" />Overdue / Critical Deadlines</p>
          <p className="mt-1 text-2xl font-bold">{kpis.overdue} <span className="text-sm font-normal text-muted-foreground">overdue</span> · {kpis.critical} <span className="text-sm font-normal text-muted-foreground">critical</span></p>
          <p className="mt-1 text-xs text-muted-foreground">Critical = High priority and due within 30 days</p>
        </div>
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="text-xs font-medium text-muted-foreground">Policy Pillar
            <select value={pillarFilter} onChange={(event) => setPillarFilter(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="All">All policy pillars</option>{pillars.map((pillar) => <option key={pillar}>{pillar}</option>)}</select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">Assignee
            <select value={assigneeFilter} onChange={(event) => setAssigneeFilter(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="All">All assignees</option>{allAssignees.map((assignee) => <option key={assignee}>{assignee}</option>)}</select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">Task Channel
            <select aria-label="Filter by task channel" value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="All">All channels</option>{TASK_CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}</select>
          </label>
          <label className="text-xs font-medium text-muted-foreground">Status
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"><option value="All">All statuses</option>{TASK_STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowMemberForm((value) => !value)}><Users className="h-4 w-4" />Add team member</Button>
            {showMemberForm && <form className="flex gap-2" onSubmit={(event) => { event.preventDefault(); const name = addAssignee(newMember); if (name) { setNewMember(''); setShowMemberForm(false); setNotice(`${name} added to the team roster.`); } }}><input autoFocus required value={newMember} onChange={(event) => setNewMember(event.target.value)} placeholder="Name or email" className="rounded-md border border-border bg-background px-3 py-1.5 text-sm" /><Button size="sm" type="submit">Add</Button></form>}
          </div>
          <div className="flex items-center gap-1 rounded-md border border-border p-1" aria-label="Gantt bar colors">
            <span className="px-2 text-xs text-muted-foreground">Color by</span>
            <Button size="sm" variant={colorMode === 'status' ? 'default' : 'ghost'} onClick={() => setColorMode('status')}>Status</Button>
            <Button size="sm" variant={colorMode === 'pillar' ? 'default' : 'ghost'} onClick={() => setColorMode('pillar')}>Policy Pillar</Button>
          </div>
        </div>
      </div>

      <p role="status" className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground">{notice}</p>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="max-h-[72vh] overflow-auto" aria-label="Interactive 2027 Gantt timeline">
          <div className="w-max">
            <div className="sticky top-0 z-40 flex h-20 border-b border-border bg-card">
              <div className={`${LEFT_PANE} z-50 flex items-center border-r border-border bg-muted px-4 text-sm font-semibold`}>Initiative / task · inline owner &amp; status</div>
              <div className="relative h-20 bg-muted" style={{ width: TIMELINE_WIDTH }}>
                {MONTHS.map((month, index) => {
                  const left = MONTHS.slice(0, index).reduce((sum, item) => sum + item.days, 0) * DAY_WIDTH;
                  return <div key={month.name} className="absolute top-0 flex h-9 items-center justify-center border-r border-border text-xs font-semibold" style={{ left, width: month.days * DAY_WIDTH }}>{month.name} 2027</div>;
                })}
                {MILESTONES.map((milestone) => <div key={milestone.date} title={`${milestone.date}: ${milestone.label}`} className={`absolute bottom-2 z-10 -translate-x-1/2 ${milestone.date === '2027-12-31' ? 'text-destructive' : 'text-accent'}`} style={{ left: isoDayOffset(milestone.date) * DAY_WIDTH }}><Flag className="h-4 w-4 fill-current" /><span className="sr-only">{milestone.label}</span></div>)}
              </div>
            </div>

            {visibleGroups.map((group) => {
              const isCollapsed = collapsed.has(group.initiativeId);
              const groupStart = group.tasks.reduce((min, task) => task.startDate < min ? task.startDate : min, group.tasks[0].startDate);
              const groupEnd = group.tasks.reduce((max, task) => task.endDate > max ? task.endDate : max, group.tasks[0].endDate);
              return (
                <div key={group.initiativeId}>
                  <div className="flex border-b border-border bg-muted/40">
                    <div className={`${LEFT_PANE} z-30 border-r border-border bg-muted`}>
                      <button type="button" onClick={() => setCollapsed((current) => { const next = new Set(current); if (next.has(group.initiativeId)) next.delete(group.initiativeId); else next.add(group.initiativeId); return next; })} className="flex min-h-16 w-full items-start gap-2 px-3 py-3 text-left" aria-expanded={!isCollapsed}>
                        {isCollapsed ? <ChevronRight className="mt-0.5 h-4 w-4 shrink-0" /> : <ChevronDown className="mt-0.5 h-4 w-4 shrink-0" />}
                        <span><span className="mr-2 text-xs font-bold text-primary">Track {group.track}</span><span className="text-sm font-semibold">{group.title}</span><span className="mt-1 block text-xs font-normal text-muted-foreground">{group.tasks.length} shown · {group.sourceOwner}</span></span>
                      </button>
                    </div>
                    <div className="relative h-16" style={timelineBackground()}>
                      <MilestoneLines />
                      <div className="absolute top-6 h-4 rounded-full bg-primary/15" title={`${group.title}: ${groupStart} to ${groupEnd}`} style={{ left: isoDayOffset(groupStart) * DAY_WIDTH, width: Math.max(12, (daysBetween(groupStart, groupEnd) + 1) * DAY_WIDTH) }} />
                    </div>
                  </div>
                  {!isCollapsed && group.tasks.map((task) => {
                    const left = isoDayOffset(task.startDate) * DAY_WIDTH;
                    const width = Math.max(44, (daysBetween(task.startDate, task.endDate) + 1) * DAY_WIDTH - 4);
                    return (
                      <div key={task.id} className="group flex border-b border-border last:border-b-0 hover:bg-muted/20">
                        <div className={`${LEFT_PANE} z-20 border-r border-border bg-card group-hover:bg-muted/40`}>
                          <div className="flex min-h-[92px] flex-col gap-2 px-3 py-2 md:min-h-[76px] md:flex-row md:items-center" onClick={() => setSelectedTaskId(task.id)}>
                            <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSelectedTaskId(task.id)}>
                              <span className="block text-xs font-semibold leading-snug">{task.title}</span>
                              <span className="mt-1 block text-[11px] text-muted-foreground">{task.startDate.slice(5)} → {task.endDate.slice(5)} · {task.progress}%</span>
                            </button>
                            <div className="flex gap-1.5" onClick={(event) => event.stopPropagation()}>
                              <select aria-label={`Assignee for ${group.title}: ${task.title}`} value={task.assignee} onChange={(event) => updateTask(task.id, { assignee: event.target.value })} className="w-[132px] rounded border border-border bg-background px-1.5 py-1 text-[11px]">{allAssignees.map((assignee) => <option key={assignee}>{assignee}</option>)}</select>
                              <select aria-label={`Status for ${group.title}: ${task.title}`} value={task.status} onChange={(event) => updateTask(task.id, { status: event.target.value as TaskStatus })} className="w-[102px] rounded border border-border bg-background px-1.5 py-1 text-[11px]">{TASK_STATUSES.map((status) => <option key={status}>{status}</option>)}</select>
                            </div>
                          </div>
                        </div>
                        <div className="relative h-[92px] md:h-[76px]" style={timelineBackground()}>
                          <MilestoneLines />
                          <button type="button" onClick={() => setSelectedTaskId(task.id)} aria-label={`Edit ${group.title}: ${task.title}, ${task.startDate} to ${task.endDate}, ${task.progress}%`} title={`${task.title} · ${task.assignee} · ${task.startDate} to ${task.endDate}`} className={`absolute left-0 top-1/2 flex h-9 -translate-y-1/2 items-center gap-1 overflow-hidden rounded-md px-1.5 text-left text-[10px] font-semibold shadow-sm transition hover:ring-2 hover:ring-ring ${barColor(task, colorMode)}`} style={{ left, width }}>
                            <span className="absolute inset-y-0 left-0 bg-foreground/15" style={{ width: `${task.progress}%` }} />
                            <span className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-background/25 text-[9px]">{initials(task.assignee)}</span>
                            <span className="relative min-w-0 flex-1 truncate">{task.title.split(':')[0]} · {task.progress}%</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
            {visibleGroups.length === 0 && <div className="w-[310px] p-8 text-center text-sm text-muted-foreground">No tasks match these filters.</div>}
          </div>
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border bg-muted/30 px-4 py-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><CalendarClock className="h-4 w-4 text-primary" />Weekly gridlines · scroll horizontally for the full year</span>
          {MILESTONES.map((milestone) => <span key={milestone.date} className="flex items-center gap-1"><Flag className={`h-3 w-3 ${milestone.date === '2027-12-31' ? 'text-destructive' : 'text-accent'}`} /><strong className="font-medium text-foreground">{milestone.date.slice(5)}</strong> {milestone.label}</span>)}
        </div>
      </div>

      <Sheet open={Boolean(selectedTask)} onOpenChange={(open) => { if (!open) setSelectedTaskId(null); }}>
        {selectedTask && <TaskEditor key={selectedTask.id} task={selectedTask} allAssignees={allAssignees} onChange={(patch) => updateTask(selectedTask.id, patch)} onAddAssignee={addAssignee} />}
      </Sheet>
    </section>
  );
}

function TaskEditor({ task, allAssignees, onChange, onAddAssignee }: {
  task: PolicyTask;
  allAssignees: string[];
  onChange: (patch: Partial<PolicyTask>) => void;
  onAddAssignee: (name: string) => string;
}) {
  const [newAssignee, setNewAssignee] = useState('');
  const [checklistText, setChecklistText] = useState('');
  const campaign = getCampaignForTask(task);
  const partners = executionPartnersData.filter((partner) => partner.initiativeId === task.initiativeId);
  const inputClass = 'mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground';

  return (
    <SheetContent className="w-[95vw] overflow-y-auto sm:max-w-2xl">
      <SheetHeader className="pr-8">
        <SheetTitle>Edit execution task</SheetTitle>
        <SheetDescription>{campaign?.title} · Changes apply immediately and save in this browser.</SheetDescription>
      </SheetHeader>
      <div className="mt-6 space-y-5 pb-8">
        <label className="block text-sm font-medium">Task title<input value={task.title} onChange={(event) => onChange({ title: event.target.value })} className={inputClass} /></label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Initiative<select value={task.initiativeId} onChange={(event) => onChange({ initiativeId: Number(event.target.value) })} className={inputClass}>{campaigns.map((item) => <option key={item.initiativeId} value={item.initiativeId}>Track {item.track}: {item.title}</option>)}</select></label>
          <label className="text-sm font-medium">Task Channel<select value={task.channel} onChange={(event) => onChange({ channel: event.target.value as PolicyTask['channel'] })} className={inputClass}>{TASK_CHANNELS.map((channel) => <option key={channel}>{channel}</option>)}</select></label>
        </div>
        <div>
          <label className="text-sm font-medium">Assignee<select aria-label="Task assignee" value={task.assignee} onChange={(event) => onChange({ assignee: event.target.value })} className={inputClass}>{allAssignees.map((assignee) => <option key={assignee}>{assignee}</option>)}</select></label>
          <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); const name = onAddAssignee(newAssignee); if (name) { onChange({ assignee: name }); setNewAssignee(''); } }}><input value={newAssignee} onChange={(event) => setNewAssignee(event.target.value)} placeholder="New team member name or email" className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm" /><Button type="submit" variant="outline" size="sm">Add &amp; assign</Button></form>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Start Date<input type="date" min="2027-01-01" max="2027-12-31" value={task.startDate} onChange={(event) => onChange({ startDate: event.target.value })} className={inputClass} /></label>
          <label className="text-sm font-medium">Due Date<input type="date" min="2027-01-01" max="2027-12-31" value={task.endDate} onChange={(event) => onChange({ endDate: event.target.value })} className={inputClass} /></label>
        </div>
        <div>
          <div className="flex items-center justify-between text-sm font-medium"><span>Progress</span><span>{task.progress}%</span></div>
          <Slider aria-label="Task progress" min={0} max={100} step={5} value={[task.progress]} onValueChange={([progress]) => onChange({ progress })} className="mt-3" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">Priority<select value={task.priority} onChange={(event) => onChange({ priority: event.target.value as PolicyTask['priority'] })} className={inputClass}>{TASK_PRIORITIES.map((priority) => <option key={priority}>{priority}</option>)}</select></label>
          <label className="text-sm font-medium">Status<select aria-label="Task status" value={task.status} onChange={(event) => onChange({ status: event.target.value as TaskStatus })} className={inputClass}>{TASK_STATUSES.map((status) => <option key={status}>{status}</option>)}</select></label>
        </div>
        <div className="rounded-lg bg-muted/60 p-4"><h3 className="text-sm font-semibold">Supplied campaign tactic</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{task.description || 'Custom task; no supplied campaign tactic.'}</p>{campaign && <p className="mt-2 text-xs text-muted-foreground">Source owner: {campaign.sourceOwner} · {campaign.sprintWindow}</p>}</div>
        <div>
          <h3 className="text-sm font-semibold">Linked execution partners ({partners.length})</h3>
          {partners.length ? <div className="mt-2 space-y-2">{partners.map((partner) => <div key={partner.id} className="rounded-lg border border-border p-3"><a href={`https://${partner.website}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-secondary hover:underline">{partner.company}</a><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{partner.role}</p></div>)}</div> : <p className="mt-2 text-sm text-muted-foreground">No execution-partner entry was supplied for this initiative.</p>}
        </div>
        <label className="block text-sm font-medium">Execution notes<textarea rows={4} value={task.notes} onChange={(event) => onChange({ notes: event.target.value })} placeholder="Decisions, blockers, follow-ups, and links…" className={inputClass} /></label>
        <div>
          <h3 className="text-sm font-semibold">Execution checklist</h3>
          <div className="mt-2 space-y-2">{task.checklist.map((item) => <div key={item.id} className="flex items-center gap-2 rounded-md border border-border p-2"><input type="checkbox" aria-label={`Complete ${item.text}`} checked={item.done} onChange={(event) => onChange({ checklist: task.checklist.map((entry) => entry.id === item.id ? { ...entry, done: event.target.checked } : entry) })} /><span className={`flex-1 text-sm ${item.done ? 'text-muted-foreground line-through' : ''}`}>{item.text}</span><Button type="button" variant="ghost" size="sm" onClick={() => onChange({ checklist: task.checklist.filter((entry) => entry.id !== item.id) })}>Remove</Button></div>)}</div>
          <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); const text = checklistText.trim(); if (!text) return; onChange({ checklist: [...task.checklist, { id: globalThis.crypto?.randomUUID?.() ?? `check-${Date.now()}`, text, done: false }] }); setChecklistText(''); }}><input value={checklistText} onChange={(event) => setChecklistText(event.target.value)} placeholder="Add a checklist item" className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm" /><Button type="submit" variant="outline" size="sm">Add item</Button></form>
        </div>
      </div>
    </SheetContent>
  );
}
