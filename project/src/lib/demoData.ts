import { supabase } from './supabase';
import type { Project, Task } from './supabase';

export async function seedDemoData(userId: string): Promise<{ projects: Project[]; tasks: Task[] }> {
  const now = new Date();
  const dueSoon = new Date(now);
  dueSoon.setDate(now.getDate() + 7);
  const dueLater = new Date(now);
  dueLater.setDate(now.getDate() + 14);
  const overdue = new Date(now);
  overdue.setDate(now.getDate() - 2);

  // Create projects
  const projectsToInsert = [
    {
      name: 'Website Redesign',
      description: 'Redesign the company website with modern UI, improved navigation, and responsive layout for all devices.',
      status: 'active' as const,
      color: 'blue',
      owner_id: userId,
      due_date: dueSoon.toISOString().split('T')[0],
    },
    {
      name: 'Mobile App Launch',
      description: 'Prepare the iOS and Android app for public launch, including final testing, app store assets, and marketing materials.',
      status: 'active' as const,
      color: 'emerald',
      owner_id: userId,
      due_date: dueLater.toISOString().split('T')[0],
    },
    {
      name: 'Q3 Marketing Campaign',
      description: 'Plan and execute the Q3 marketing push across social media, email, and paid ads with new creative assets.',
      status: 'planning' as const,
      color: 'amber',
      owner_id: userId,
      due_date: null,
    },
    {
      name: 'API Migration',
      description: 'Migrate legacy REST API endpoints to the new GraphQL service layer with zero downtime.',
      status: 'on_hold' as const,
      color: 'violet',
      owner_id: userId,
      due_date: null,
    },
  ];

  const { data: projectsData, error: projectsError } = await supabase
    .from('projects')
    .insert(projectsToInsert)
    .select('*');

  if (projectsError) throw projectsError;
  const projects = projectsData as Project[];

  // Add user as member
  const memberInserts = projects.map((p) => ({
    project_id: p.id,
    user_id: userId,
    role: 'owner' as const,
  }));
  await supabase.from('project_members').insert(memberInserts);

  // Create tasks
  const tasksToInsert: {
    project_id: string;
    title: string;
    description: string;
    status: string;
    priority: string;
    assignee_id: string;
    created_by: string;
    due_date: string | null;
    position: number;
  }[] = [];

  let position = 0;

  // Website Redesign tasks
  const website = projects[0];
  tasksToInsert.push(
    { project_id: website.id, title: 'Create wireframes for homepage', description: 'Design low-fidelity wireframes for the new homepage layout', status: 'done', priority: 'high', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
    { project_id: website.id, title: 'Develop responsive navigation', description: 'Build the new responsive navigation with mobile hamburger menu', status: 'in_progress', priority: 'high', assignee_id: userId, created_by: userId, due_date: dueSoon.toISOString().split('T')[0], position: position++ },
    { project_id: website.id, title: 'Design hero section illustrations', description: 'Create custom illustrations for the new hero section', status: 'todo', priority: 'medium', assignee_id: userId, created_by: userId, due_date: dueSoon.toISOString().split('T')[0], position: position++ },
    { project_id: website.id, title: 'Optimize page load speed', description: 'Audit and improve Core Web Vitals scores to under 2.5s LCP', status: 'todo', priority: 'urgent', assignee_id: userId, created_by: userId, due_date: overdue.toISOString().split('T')[0], position: position++ },
    { project_id: website.id, title: 'Set up A/B testing framework', description: 'Implement split testing for the new landing page variants', status: 'review', priority: 'medium', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
  );

  // Mobile App Launch tasks
  const mobile = projects[1];
  tasksToInsert.push(
    { project_id: mobile.id, title: 'Finalize app store screenshots', description: 'Create high-quality screenshots for App Store and Play Store listings', status: 'done', priority: 'high', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
    { project_id: mobile.id, title: 'Run final QA on iOS', description: 'Complete end-to-end testing on iPhone 14, 15, and SE devices', status: 'in_progress', priority: 'urgent', assignee_id: userId, created_by: userId, due_date: dueSoon.toISOString().split('T')[0], position: position++ },
    { project_id: mobile.id, title: 'Prepare launch announcement blog', description: 'Write the blog post announcing the app launch to users', status: 'todo', priority: 'medium', assignee_id: userId, created_by: userId, due_date: dueLater.toISOString().split('T')[0], position: position++ },
    { project_id: mobile.id, title: 'Submit to App Store for review', description: 'Submit the iOS app to Apple App Store review queue', status: 'todo', priority: 'high', assignee_id: userId, created_by: userId, due_date: dueSoon.toISOString().split('T')[0], position: position++ },
  );

  // Q3 Marketing Campaign tasks
  const marketing = projects[2];
  tasksToInsert.push(
    { project_id: marketing.id, title: 'Draft social media content calendar', description: 'Plan 30 days of posts across Twitter, LinkedIn, and Instagram', status: 'done', priority: 'medium', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
    { project_id: marketing.id, title: 'Create email nurture sequence', description: 'Design 5-email drip campaign for new leads', status: 'in_progress', priority: 'high', assignee_id: userId, created_by: userId, due_date: dueLater.toISOString().split('T')[0], position: position++ },
    { project_id: marketing.id, title: 'Book influencer partnerships', description: 'Reach out to 10 industry influencers for sponsored content', status: 'todo', priority: 'medium', assignee_id: userId, created_by: userId, due_date: dueLater.toISOString().split('T')[0], position: position++ },
  );

  // API Migration tasks
  const api = projects[3];
  tasksToInsert.push(
    { project_id: api.id, title: 'Map legacy endpoints to new schema', description: 'Document all existing REST endpoints and their GraphQL equivalents', status: 'done', priority: 'high', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
    { project_id: api.id, title: 'Write migration scripts', description: 'Create data migration scripts for zero-downtime deployment', status: 'done', priority: 'high', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
    { project_id: api.id, title: 'Update API documentation', description: 'Publish new GraphQL API docs and deprecate old REST docs', status: 'todo', priority: 'medium', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
    { project_id: api.id, title: 'Performance benchmark new API', description: 'Run load tests to compare GraphQL vs REST response times', status: 'todo', priority: 'low', assignee_id: userId, created_by: userId, due_date: null, position: position++ },
  );

  const { data: tasksData, error: tasksError } = await supabase
    .from('tasks')
    .insert(tasksToInsert)
    .select('*');

  if (tasksError) throw tasksError;
  const tasks = tasksData as Task[];

  return { projects, tasks };
}
