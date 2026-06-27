import type { ProjectStatus, TaskStatus, TaskPriority } from './supabase';

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; color: string; dot: string }
> = {
  planning: { label: 'Planning', color: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  active: { label: 'Active', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
  on_hold: { label: 'On Hold', color: 'bg-amber-100 text-amber-700', dot: 'bg-amber-500' },
  completed: { label: 'Completed', color: 'bg-emerald-100 text-emerald-700', dot: 'bg-emerald-500' },
};

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; color: string; bar: string }
> = {
  todo: { label: 'To Do', color: 'text-slate-600', bar: 'bg-slate-400' },
  in_progress: { label: 'In Progress', color: 'text-blue-600', bar: 'bg-blue-500' },
  review: { label: 'In Review', color: 'text-amber-600', bar: 'bg-amber-500' },
  done: { label: 'Done', color: 'text-emerald-600', bar: 'bg-emerald-500' },
};

export const TASK_PRIORITY_META: Record<
  TaskPriority,
  { label: string; color: string; ring: string }
> = {
  low: { label: 'Low', color: 'text-slate-600 bg-slate-100', ring: 'ring-slate-200' },
  medium: { label: 'Medium', color: 'text-sky-700 bg-sky-100', ring: 'ring-sky-200' },
  high: { label: 'High', color: 'text-orange-700 bg-orange-100', ring: 'ring-orange-200' },
  urgent: { label: 'Urgent', color: 'text-red-700 bg-red-100', ring: 'ring-red-200' },
};

export const PROJECT_COLORS = [
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
  'cyan',
  'orange',
  'indigo',
];

export const PROJECT_COLOR_META: Record<string, { bg: string; text: string; gradient: string }> = {
  blue: { bg: 'bg-blue-500', text: 'text-blue-600', gradient: 'from-blue-500 to-blue-600' },
  emerald: { bg: 'bg-emerald-500', text: 'text-emerald-600', gradient: 'from-emerald-500 to-emerald-600' },
  amber: { bg: 'bg-amber-500', text: 'text-amber-600', gradient: 'from-amber-500 to-amber-600' },
  rose: { bg: 'bg-rose-500', text: 'text-rose-600', gradient: 'from-rose-500 to-rose-600' },
  violet: { bg: 'bg-violet-500', text: 'text-violet-600', gradient: 'from-violet-500 to-violet-600' },
  cyan: { bg: 'bg-cyan-500', text: 'text-cyan-600', gradient: 'from-cyan-500 to-cyan-600' },
  orange: { bg: 'bg-orange-500', text: 'text-orange-600', gradient: 'from-orange-500 to-orange-600' },
  indigo: { bg: 'bg-indigo-500', text: 'text-indigo-600', gradient: 'from-indigo-500 to-indigo-600' },
};

export const TASK_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'review', 'done'];
export const TASK_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
export const PROJECT_STATUSES: ProjectStatus[] = ['planning', 'active', 'on_hold', 'completed'];
