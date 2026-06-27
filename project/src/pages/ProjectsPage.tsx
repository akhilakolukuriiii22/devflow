import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Project, Task, ProjectStatus } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import { seedDemoData } from '../lib/demoData';
import {
  PROJECT_STATUS_META,
  PROJECT_COLOR_META,
  PROJECT_COLORS,
  PROJECT_STATUSES,
} from '../lib/constants';
import {
  Plus,
  FolderKanban,
  ArrowLeft,
  Calendar,
  Users,
  CheckSquare,
  Trash2,
  Loader2,
} from 'lucide-react';
import TaskBoard from './TaskBoard';

interface ProjectWithCounts extends Project {
  task_count: number;
  member_count: number;
}

export default function ProjectsPage() {
  const { user } = useAuth();
  const { show } = useToast();
  const [projects, setProjects] = useState<ProjectWithCounts[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState<ProjectWithCounts | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  // form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('planning');
  const [color, setColor] = useState('blue');
  const [dueDate, setDueDate] = useState('');

  const loadProjects = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      show('Failed to load projects', 'error');
      setLoading(false);
      return;
    }

    const projectList = (data ?? []) as Project[];
    if (projectList.length === 0) {
      setProjects([]);
      setLoading(false);
      return;
    }

    const projectIds = projectList.map((p) => p.id);
    const [tasksRes, membersRes] = await Promise.all([
      supabase.from('tasks').select('project_id').in('project_id', projectIds),
      supabase.from('project_members').select('project_id').in('project_id', projectIds),
    ]);

    const taskRows = (tasksRes.data ?? []) as Pick<Task, 'project_id'>[];
    const memberRows = (membersRes.data ?? []) as Pick<{ project_id: string }, 'project_id'>[];

    const withCounts: ProjectWithCounts[] = projectList.map((p) => ({
      ...p,
      task_count: taskRows.filter((t) => t.project_id === p.id).length,
      member_count: memberRows.filter((m) => m.project_id === p.id).length + 1,
    }));

    setProjects(withCounts);
    setLoading(false);
  }, [show]);

  const autoSeed = useCallback(async () => {
    if (!user) return;
    try {
      const { count } = await supabase.from('projects').select('*', { count: 'exact', head: true });
      if (count === 0) {
        await seedDemoData(user.id);
        await loadProjects();
      }
    } catch {
      // ignore auto-seed errors
    }
  }, [user, loadProjects]);

  useEffect(() => {
    loadProjects();
    autoSeed();
  }, [loadProjects, autoSeed]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setCreating(true);
    try {
      const { data: projectData, error } = await supabase
        .from('projects')
        .insert({
          name,
          description,
          status,
          color,
          owner_id: user.id,
          due_date: dueDate || null,
        })
        .select('*')
        .single();

      if (error) throw error;

      const newProject = projectData as Project;
      await supabase
        .from('project_members')
        .insert({ project_id: newProject.id, user_id: user.id, role: 'owner' });

      show('Project created successfully', 'success');
      setModalOpen(false);
      setName('');
      setDescription('');
      setStatus('planning');
      setColor('blue');
      setDueDate('');
      loadProjects();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create project';
      show(msg, 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (projectId: string) => {
    if (!confirm('Delete this project and all its tasks? This cannot be undone.')) return;
    const { error } = await supabase.from('projects').delete().eq('id', projectId);
    if (error) {
      show('Failed to delete project', 'error');
      return;
    }
    show('Project deleted', 'success');
    setSelectedProject(null);
    loadProjects();
  };

  // ---- Project Detail View ----
  if (selectedProject) {
    return (
      <div className="p-6 lg:p-8 max-w-7xl mx-auto">
        <button
          onClick={() => {
            setSelectedProject(null);
            loadProjects();
          }}
          className="mb-4 flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition"
        >
          <ArrowLeft className="h-4 w-4" /> Back to projects
        </button>

        <div className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`h-12 w-12 flex-shrink-0 rounded-xl bg-gradient-to-br ${
                (PROJECT_COLOR_META[selectedProject.color] ?? PROJECT_COLOR_META.blue).gradient
              }`}
            />
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{selectedProject.name}</h1>
              <p className="mt-1 text-sm text-slate-500 max-w-2xl">
                {selectedProject.description || 'No description provided.'}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${
                    PROJECT_STATUS_META[selectedProject.status].color
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${PROJECT_STATUS_META[selectedProject.status].dot}`} />
                  {PROJECT_STATUS_META[selectedProject.status].label}
                </span>
                <span className="flex items-center gap-1">
                  <CheckSquare className="h-3.5 w-3.5" /> {selectedProject.task_count} tasks
                </span>
                <span className="flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {selectedProject.member_count} members
                </span>
                {selectedProject.due_date && (
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    Due {new Date(selectedProject.due_date).toLocaleDateString()}
                  </span>
                )}
              </div>
            </div>
          </div>
          {selectedProject.owner_id === user?.id && (
            <button
              onClick={() => handleDelete(selectedProject.id)}
              className="flex items-center gap-2 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 transition hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" /> Delete
            </button>
          )}
        </div>

        <TaskBoard project={selectedProject} />
      </div>
    );
  }

  // ---- Projects List View ----
  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-500">Manage and track all your projects</p>
        </div>
        <button
          onClick={() => setModalOpen(true)}
          className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" /> New Project
        </button>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" />
        </div>
      ) : projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 py-20">
          <FolderKanban className="h-12 w-12 text-slate-300" />
          <p className="mt-4 text-sm font-medium text-slate-600">No projects yet</p>
          <p className="mt-1 text-sm text-slate-400">Create your first project to get started</p>
          <button
            onClick={() => setModalOpen(true)}
            className="mt-4 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> New Project
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((project) => {
            const meta = PROJECT_STATUS_META[project.status];
            const colorMeta = PROJECT_COLOR_META[project.color] ?? PROJECT_COLOR_META.blue;
            return (
              <button
                key={project.id}
                onClick={() => setSelectedProject(project)}
                className="group text-left rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-slate-300 hover:shadow-lg hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className={`h-11 w-11 rounded-xl bg-gradient-to-br ${colorMeta.gradient}`} />
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${meta.color}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                    {meta.label}
                  </span>
                </div>
                <h3 className="font-semibold text-slate-900 group-hover:text-slate-700">
                  {project.name}
                </h3>
                <p className="mt-1.5 text-sm text-slate-500 line-clamp-2 min-h-[2.5rem]">
                  {project.description || 'No description'}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1">
                    <CheckSquare className="h-3.5 w-3.5" /> {project.task_count} tasks
                  </span>
                  <span className="flex items-center gap-1">
                    <Users className="h-3.5 w-3.5" /> {project.member_count} members
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New Project">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Project Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Mobile App Redesign"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="What is this project about?"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {PROJECT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {PROJECT_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Due Date</label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Color</label>
            <div className="flex flex-wrap gap-2">
              {PROJECT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-8 w-8 rounded-lg bg-gradient-to-br ${
                    (PROJECT_COLOR_META[c] ?? PROJECT_COLOR_META.blue).gradient
                  } transition ${color === c ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Project
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
