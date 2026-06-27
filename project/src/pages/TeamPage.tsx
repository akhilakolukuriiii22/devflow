import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile, Task } from '../lib/supabase';
import Avatar from '../components/ui/Avatar';
import { CheckSquare, FolderKanban, Mail, Briefcase } from 'lucide-react';

interface TeamMember extends Profile {
  project_count: number;
  task_count: number;
  completed_count: number;
}

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      // Get all project members I can see
      const { data: memberRows } = await supabase.from('project_members').select('user_id, project_id');
      const { data: projects } = await supabase.from('projects').select('id');
      const projectIds = (projects ?? []).map((p: { id: string }) => p.id);

      let tasks: Task[] = [];
      if (projectIds.length > 0) {
        const { data: taskData } = await supabase
          .from('tasks')
          .select('*')
          .in('project_id', projectIds);
        tasks = (taskData ?? []) as Task[];
      }

      const memberIds = Array.from(new Set((memberRows ?? []).map((m: { user_id: string }) => m.user_id)));
      if (memberIds.length === 0) {
        setMembers([]);
        setLoading(false);
        return;
      }

      const { data: profiles } = await supabase.from('profiles').select('*').in('id', memberIds);
      const profileList = (profiles ?? []) as Profile[];

      const enriched: TeamMember[] = profileList.map((p) => {
        const memberProjectIds = (memberRows ?? [])
          .filter((m: { user_id: string }) => m.user_id === p.id)
          .map((m: { project_id: string }) => m.project_id);
        const memberTasks = tasks.filter((t) => t.assignee_id === p.id);
        return {
          ...p,
          project_count: new Set(memberProjectIds).size,
          task_count: memberTasks.length,
          completed_count: memberTasks.filter((t) => t.status === 'done').length,
        };
      });

      setMembers(enriched);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-slate-900" />
      </div>
    );
  }

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">Team</h1>
        <p className="mt-1 text-sm text-slate-500">Everyone collaborating across your projects</p>
      </div>

      {members.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 py-20">
          <Briefcase className="h-12 w-12 text-slate-300" />
          <p className="mt-4 text-sm font-medium text-slate-600">No team members yet</p>
          <p className="mt-1 text-sm text-slate-400">
            Team members appear here once they join a project
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {members.map((member) => (
            <div
              key={member.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 transition hover:shadow-md"
            >
              <div className="flex items-center gap-4">
                <Avatar
                  name={member.full_name}
                  avatarUrl={member.avatar_url}
                  size="lg"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold text-slate-900">{member.full_name}</h3>
                  <p className="truncate text-sm text-slate-500">
                    {member.title || 'Team Member'}
                  </p>
                </div>
              </div>

              {member.bio && (
                <p className="mt-3 text-sm text-slate-500 line-clamp-2">{member.bio}</p>
              )}

              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 text-slate-400">
                    <FolderKanban className="h-3.5 w-3.5" />
                  </div>
                  <p className="mt-1 text-lg font-bold text-slate-900">{member.project_count}</p>
                  <p className="text-xs text-slate-500">Projects</p>
                </div>
                <div className="text-center border-x border-slate-100">
                  <div className="flex items-center justify-center gap-1 text-slate-400">
                    <CheckSquare className="h-3.5 w-3.5" />
                  </div>
                  <p className="mt-1 text-lg font-bold text-slate-900">{member.task_count}</p>
                  <p className="text-xs text-slate-500">Tasks</p>
                </div>
                <div className="text-center">
                  <div className="flex items-center justify-center gap-1 text-emerald-500">
                    <CheckSquare className="h-3.5 w-3.5" />
                  </div>
                  <p className="mt-1 text-lg font-bold text-slate-900">{member.completed_count}</p>
                  <p className="text-xs text-slate-500">Done</p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-400">
                <Mail className="h-3.5 w-3.5" />
                <span className="truncate">Joined {new Date(member.created_at).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
