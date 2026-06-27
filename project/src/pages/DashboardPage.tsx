import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Project, Task, ProjectMember, Profile } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import {
  PROJECT_STATUS_META,
  TASK_STATUS_META,
  PROJECT_COLOR_META,
} from '../lib/constants';
import type { Page } from '../components/AppLayout';
import Avatar from '../components/ui/Avatar';
import {
  FolderKanban,
  CheckSquare,
  Clock,
  TrendingUp,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { seedDemoData } from '../lib/demoData';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
interface DashboardData {
  projects: (Project & { member_count: number; task_count: number })[];
  tasks: Task[];
  teamMembers: Profile[];
}

export default function DashboardPage({ onNavigate }: { onNavigate: (page: Page) => void }) {
  const { profile, user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const [projectsRes, membersRes] = await Promise.all([
      supabase.from('projects').select('*').order('created_at', { ascending: false }),
      supabase.from('project_members').select('user_id'),
    ]);

    const projects = (projectsRes.data ?? []) as Project[];
    const memberRows = (membersRes.data ?? []) as Pick<ProjectMember, 'user_id'>[];

    const projectIds = projects.map((p) => p.id);
    let tasks: Task[] = [];
    if (projectIds.length > 0) {
      const { data: taskData } = await supabase
        .from('tasks')
        .select('*')
        .in('project_id', projectIds)
        .order('created_at', { ascending: false });
      tasks = (taskData ?? []) as Task[];
    }

    const memberIds = Array.from(new Set(memberRows.map((m) => m.user_id)));
    let teamMembers: Profile[] = [];
    if (memberIds.length > 0) {
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('*')
        .in('id', memberIds);
      teamMembers = (profilesData ?? []) as Profile[];
    }

    const projectsWithMeta = projects.map((p) => ({
      ...p,
      member_count: memberRows.filter((m) => m.user_id === p.owner_id).length + 1,
      task_count: tasks.filter((t) => t.project_id === p.id).length,
    }));

    setData({ projects: projectsWithMeta, tasks, teamMembers });
    setLoading(false);
  }, []);

  const autoSeed = useCallback(async () => {
    if (!user) return;
    try {
      const { count } = await supabase.from('projects').select('*', { count: 'exact', head: true });
      if (count === 0) {
        await seedDemoData(user.id);
        await loadData();
      }
    } catch {
      // ignore auto-seed errors
    }
  }, [user, loadData]);

  useEffect(() => {
    loadData();
    autoSeed();
  }, [loadData, autoSeed]);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" />
      </div>
    );
  }

  const totalTasks = data?.tasks.length ?? 0;
  const doneTasks = data?.tasks.filter((t) => t.status === 'done').length ?? 0;
  const inProgress = data?.tasks.filter((t) => t.status === 'in_progress').length ?? 0;
  const completionRate = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const urgentTasks = data?.tasks.filter((t) => t.priority === 'urgent' && t.status !== 'done') ?? [];

  const stats = [
    {
      label: 'Total Projects',
      value: data?.projects.length ?? 0,
      icon: FolderKanban,
      color: 'bg-blue-500',
      bg: 'bg-blue-50',
    },
    {
      label: 'Total Tasks',
      value: totalTasks,
      icon: CheckSquare,
      color: 'bg-emerald-500',
      bg: 'bg-emerald-50',
    },
    {
      label: 'In Progress',
      value: inProgress,
      icon: Clock,
      color: 'bg-amber-500',
      bg: 'bg-amber-50',
    },
    {
      label: 'Completion Rate',
      value: `${completionRate}%`,
      icon: TrendingUp,
      color: 'bg-violet-500',
      bg: 'bg-violet-50',
    },
  ];

  // Task distribution by status
  const statusCounts = {
    todo: data?.tasks.filter((t) => t.status === 'todo').length ?? 0,
    in_progress: data?.tasks.filter((t) => t.status === 'in_progress').length ?? 0,
    review: data?.tasks.filter((t) => t.status === 'review').length ?? 0,
    done: doneTasks,
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome back, {profile?.full_name?.split(' ')[0] || 'there'} 👋
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Here's what's happening across your workspace today.
        </p>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 mb-8">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.bg}`}>
                  <Icon className={`h-5.5 w-5.5 ${stat.color.replace('bg-', 'text-')}`} />
                </div>
              </div>
              <p className="mt-4 text-3xl font-bold text-slate-900">{stat.value}</p>
              <p className="mt-1 text-sm text-slate-500">{stat.label}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Task distribution chart */}
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-6">Task Distribution</h2>
          <div className="space-y-4">
            {(['todo', 'in_progress', 'review', 'done'] as const).map((status) => {
              const count = statusCounts[status];
              const pct = totalTasks > 0 ? (count / totalTasks) * 100 : 0;
              const meta = TASK_STATUS_META[status];
              return (
                <div key={status}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={`text-sm font-medium ${meta.color}`}>{meta.label}</span>
                    <span className="text-sm text-slate-500">
                      {count} {count === 1 ? 'task' : 'tasks'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${meta.bar} transition-all duration-700 ease-out`}
                      style={{ width: `${pct}%` }}
                    />
                    <div className="mt-6 h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={[{name:'To Do',value:statusCounts.todo||0},{name:'In Progress',value:statusCounts.in_progress||0},{name:'In Review',value:statusCounts.review||0},{name:'Done',value:statusCounts.done||0}]} cx="50%" cy="50%" outerRadius={80} dataKey="value">
                            <Cell fill="#3b82f6"/><Cell fill="#f59e0b"/><Cell fill="#8b5cf6"/><Cell fill="#10b981"/>
                          </Pie>
                          <Tooltip/><Legend/>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Urgent tasks */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-2 mb-4">
            <AlertCircle className="h-5 w-5 text-red-500" />
            <h2 className="text-lg font-semibold text-slate-900">Urgent Tasks</h2>
          </div>
          {urgentTasks.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">No urgent tasks. Nice work!</p>
          ) : (
            <div className="space-y-3">
              {urgentTasks.slice(0, 5).map((task) => {
                const project = data?.projects.find((p) => p.id === task.project_id);
                return (
                  <div key={task.id} className="flex items-start gap-3 rounded-xl border border-slate-100 p-3">
                    <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-red-500" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
                      <p className="truncate text-xs text-slate-500">{project?.name}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent projects */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-900">Recent Projects</h2>
          <button
            onClick={() => onNavigate('projects')}
            className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 transition"
          >
            View all <ArrowRight className="h-4 w-4" />
          </button>
        </div>
        {data?.projects.length === 0 ? (
          <div className="py-12 text-center">
            <FolderKanban className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm text-slate-500">No projects yet. Create one to get started!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {data?.projects.slice(0, 6).map((project) => {
              const meta = PROJECT_STATUS_META[project.status];
              const colorMeta = PROJECT_COLOR_META[project.color] ?? PROJECT_COLOR_META.blue;
              const projTasks = data?.tasks.filter((t) => t.project_id === project.id) ?? [];
              const projDone = projTasks.filter((t) => t.status === 'done').length;
              const projPct = projTasks.length > 0 ? Math.round((projDone / projTasks.length) * 100) : 0;
              return (
                <button
                  key={project.id}
                  onClick={() => onNavigate('projects')}
                  className="text-left rounded-xl border border-slate-200 p-4 transition hover:border-slate-300 hover:shadow-sm"
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`h-9 w-9 rounded-lg bg-gradient-to-br ${colorMeta.gradient}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-slate-900">{project.name}</p>
                      <span className={`inline-flex items-center gap-1 text-xs ${meta.color}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {meta.label}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-slate-500 mb-3 line-clamp-2">{project.description || 'No description'}</p>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{project.task_count} tasks</span>
                    <span>{projPct}% done</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${colorMeta.bg} transition-all duration-500`}
                      style={{ width: `${projPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Team members */}
      {data && data.teamMembers.length > 0 && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4">Your Team</h2>
          <div className="flex flex-wrap gap-4">
            {data.teamMembers.slice(0, 8).map((member) => (
              <div key={member.id} className="flex items-center gap-2.5">
                <Avatar name={member.full_name} avatarUrl={member.avatar_url} size="md" />
                <div>
                  <p className="text-sm font-medium text-slate-900">{member.full_name}</p>
                  <p className="text-xs text-slate-500">{member.title || 'Team Member'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
