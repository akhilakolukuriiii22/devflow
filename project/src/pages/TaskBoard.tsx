import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import type { Project, Task, TaskStatus, TaskPriority, Profile, TaskWithMeta } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ui/Toast';
import Modal from '../components/ui/Modal';
import Avatar from '../components/ui/Avatar';
import {
  TASK_STATUS_META,
  TASK_PRIORITY_META,
  TASK_STATUSES,
  TASK_PRIORITIES,
} from '../lib/constants';
import {
  Plus,
  Trash2,
  Loader2,
  Calendar,
  GripVertical,
  CheckCircle2,
} from 'lucide-react';

interface TaskBoardProps {
  project: Project;
}

export default function TaskBoard({ project }: TaskBoardProps) {
  const { user } = useAuth();
  const { show } = useToast();
  const [tasks, setTasks] = useState<TaskWithMeta[]>([]);
  const [members, setMembers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskWithMeta | null>(null);
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeId, setAssigneeId] = useState<string>('');
  const [dueDate, setDueDate] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMembers = useCallback(async () => {
    const { data: memberRows } = await supabase
      .from('project_members')
      .select('user_id')
      .eq('project_id', project.id);

    const memberIds = [
      ...new Set([
        project.owner_id,
        ...((memberRows ?? []).map((m: { user_id: string }) => m.user_id)),
      ]),
    ];

    if (memberIds.length === 0) {
      setMembers([]);
      return;
    }
    const { data: profiles } = await supabase.from('profiles').select('*').in('id', memberIds);
    setMembers((profiles ?? []) as Profile[]);
  }, [project.id, project.owner_id]);

  const loadTasks = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .eq('project_id', project.id)
      .order('position', { ascending: true });

    if (error) {
      show('Failed to load tasks', 'error');
      setLoading(false);
      return;
    }

    const taskList = (data ?? []) as Task[];
    const assigneeIds = [...new Set(taskList.map((t) => t.assignee_id).filter(Boolean))] as string[];

    let assigneeMap: Record<string, Profile> = {};
    if (assigneeIds.length > 0) {
      const { data: profiles } = await supabase.from('profiles').select('*').in('id', assigneeIds);
      (profiles ?? []).forEach((p: Profile) => {
        assigneeMap[p.id] = p;
      });
    }

    const withMeta: TaskWithMeta[] = taskList.map((t) => ({
      ...t,
      assignee: t.assignee_id ? assigneeMap[t.assignee_id] ?? null : null,
    }));

    setTasks(withMeta);
    setLoading(false);
  }, [project.id, show]);

  useEffect(() => {
    loadTasks();
    loadMembers();
  }, [loadTasks, loadMembers]);

  // close menu on outside click
  useEffect(() => {
    if (!openMenuId) return;
    const handler = () => setOpenMenuId(null);
    window.addEventListener('click', handler);
    return () => window.removeEventListener('click', handler);
  }, [openMenuId]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setStatus('todo');
    setPriority('medium');
    setAssigneeId('');
    setDueDate('');
    setEditingTask(null);
  };

  const openCreate = () => {
    resetForm();
    setModalOpen(true);
  };

  const openEdit = (task: TaskWithMeta) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setStatus(task.status);
    setPriority(task.priority);
    setAssigneeId(task.assignee_id ?? '');
    setDueDate(task.due_date ?? '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    try {
      if (editingTask) {
        const { error } = await supabase
          .from('tasks')
          .update({
            title,
            description,
            status,
            priority,
            assignee_id: assigneeId || null,
            due_date: dueDate || null,
          })
          .eq('id', editingTask.id);
        if (error) throw error;
        show('Task updated', 'success');
      } else {
        const { error } = await supabase.from('tasks').insert({
          project_id: project.id,
          title,
          description,
          status,
          priority,
          assignee_id: assigneeId || null,
          due_date: dueDate || null,
          created_by: user.id,
        });
        if (error) throw error;
        show('Task created', 'success');
      }
      setModalOpen(false);
      resetForm();
      loadTasks();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save task';
      show(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;
    // optimistic update
    setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)));
    setOpenMenuId(null);
    const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', taskId);
    if (error) {
      show('Failed to update status', 'error');
      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: task.status } : t)));
    }
  };

  const handleDelete = async (taskId: string) => {
    if (!confirm('Delete this task?')) return;
    const { error } = await supabase.from('tasks').delete().eq('id', taskId);
    if (error) {
      show('Failed to delete task', 'error');
      return;
    }
    show('Task deleted', 'success');
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
  };

  const tasksByStatus = (s: TaskStatus) => tasks.filter((t) => t.status === s);

  return (
    <div>
      <div className="mb-5 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Task Board</h2>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" /> Add Task
        </button>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {TASK_STATUSES.map((colStatus) => {
            const colTasks = tasksByStatus(colStatus);
            const meta = TASK_STATUS_META[colStatus];
            return (
              <div key={colStatus} className="rounded-2xl bg-slate-100/70 p-3">
                <div className="mb-3 flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 rounded-full ${meta.bar}`} />
                    <span className={`text-sm font-semibold ${meta.color}`}>{meta.label}</span>
                    <span className="text-xs font-medium text-slate-400">{colTasks.length}</span>
                  </div>
                </div>
                <div className="space-y-2.5 min-h-[100px]">
                  {colTasks.map((task) => {
                    const pMeta = TASK_PRIORITY_META[task.priority];
                    return (
                      <div
                        key={task.id}
                        className="group rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm transition hover:shadow-md cursor-pointer"
                        onClick={() => openEdit(task)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium text-slate-900 leading-snug">
                            {task.title}
                          </p>
                          <div className="relative flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuId(openMenuId === task.id ? null : task.id);
                              }}
                              className="rounded p-1 text-slate-400 opacity-0 transition group-hover:opacity-100 hover:bg-slate-100"
                            >
                              <GripVertical className="h-4 w-4" />
                            </button>
                            {openMenuId === task.id && (
                              <div className="absolute right-0 top-7 z-20 w-44 rounded-xl border border-slate-200 bg-white py-1.5 shadow-xl">
                                <p className="px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
                                  Move to
                                </p>
                                {TASK_STATUSES.filter((s) => s !== task.status).map((s) => (
                                  <button
                                    key={s}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStatusChange(task.id, s);
                                    }}
                                    className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-slate-700 transition hover:bg-slate-50"
                                  >
                                    <span className={`h-2 w-2 rounded-full ${TASK_STATUS_META[s].bar}`} />
                                    {TASK_STATUS_META[s].label}
                                  </button>
                                ))}
                                <div className="my-1 border-t border-slate-100" />
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleDelete(task.id);
                                  }}
                                  className="flex w-full items-center gap-2 px-3 py-1.5 text-sm text-red-600 transition hover:bg-red-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" /> Delete
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {task.description && (
                          <p className="mt-1.5 text-xs text-slate-500 line-clamp-2">
                            {task.description}
                          </p>
                        )}

                        <div className="mt-3 flex items-center justify-between">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${pMeta.color}`}
                          >
                            {pMeta.label}
                          </span>
                          <div className="flex items-center gap-2">
                            {task.due_date && (
                              <span className="flex items-center gap-1 text-xs text-slate-400">
                                <Calendar className="h-3 w-3" />
                                {new Date(task.due_date).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                })}
                              </span>
                            )}
                            {task.assignee && (
                              <Avatar
                                name={task.assignee.full_name}
                                avatarUrl={task.assignee.avatar_url}
                                size="sm"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {colTasks.length === 0 && (
                    <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center">
                      <p className="text-xs text-slate-400">No tasks</p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Task Modal */}
      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          resetForm();
        }}
        title={editingTask ? 'Edit Task' : 'New Task'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Add more details..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_META[s].label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {TASK_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {TASK_PRIORITY_META[p].label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Assignee</label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.full_name}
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
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                resetForm();
              }}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
              {editingTask ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
