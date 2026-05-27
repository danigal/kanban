import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  CircleDashed,
  Clock3,
  Loader2,
  Plus,
  Search,
  UserRound,
} from 'lucide-react';
import { CSSProperties, FormEvent, useEffect, useMemo, useState } from 'react';

type TaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'REVIEW' | 'DONE';
type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';

type Project = {
  id: string;
  name: string;
  description: string;
  color: string;
  taskCount: number;
  recentTasks: Task[];
};

type Task = {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: string;
  dueDate: string | null;
  projectId: string;
};

const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const statusColumns: Array<{ id: TaskStatus; label: string; icon: typeof CircleDashed }> = [
  { id: 'BACKLOG', label: 'Backlog', icon: CircleDashed },
  { id: 'TODO', label: 'To do', icon: Clock3 },
  { id: 'IN_PROGRESS', label: 'In progress', icon: Loader2 },
  { id: 'REVIEW', label: 'Review', icon: AlertCircle },
  { id: 'DONE', label: 'Done', icon: CheckCircle2 },
];

const priorityClasses: Record<TaskPriority, string> = {
  LOW: 'border-slate-200 bg-slate-50 text-slate-600',
  MEDIUM: 'border-blue-200 bg-blue-50 text-blue-700',
  HIGH: 'border-amber-200 bg-amber-50 text-amber-700',
  URGENT: 'border-rose-200 bg-rose-50 text-rose-700',
};

const priorityOptions: TaskPriority[] = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

export function ProjectDashboard() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [creating, setCreating] = useState(false);
  const [newTask, setNewTask] = useState({
    title: '',
    assignee: '',
    dueDate: '',
    priority: 'MEDIUM' as TaskPriority,
  });

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
  );

  useEffect(() => {
    let ignore = false;

    async function loadProjects() {
      setLoadingProjects(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/projects`);
        if (!response.ok) {
          throw new Error('Unable to load projects.');
        }

        const data = (await response.json()) as Project[];
        if (!ignore) {
          setProjects(data);
          setSelectedProjectId((current) => current || data[0]?.id || '');
        }
      } catch (loadError) {
        if (!ignore) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load projects.');
        }
      } finally {
        if (!ignore) {
          setLoadingProjects(false);
        }
      }
    }

    loadProjects();

    return () => {
      ignore = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedProjectId) {
      setTasks([]);
      return;
    }

    let ignore = false;

    async function loadTasks() {
      setLoadingTasks(true);
      setError(null);

      try {
        const response = await fetch(`${API_URL}/tasks?projectId=${selectedProjectId}`);
        if (!response.ok) {
          throw new Error('Unable to load tasks.');
        }

        const data = (await response.json()) as Task[];
        if (!ignore) {
          setTasks(data);
        }
      } catch (loadError) {
        if (!ignore) {
          setError(loadError instanceof Error ? loadError.message : 'Unable to load tasks.');
        }
      } finally {
        if (!ignore) {
          setLoadingTasks(false);
        }
      }
    }

    loadTasks();

    return () => {
      ignore = true;
    };
  }, [selectedProjectId]);

  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? projects[0];

  const filteredTasks = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) {
      return tasks;
    }

    return tasks.filter((task) =>
      [task.title, task.description, task.assignee, task.priority].some((value) =>
        value.toLowerCase().includes(query),
      ),
    );
  }, [search, tasks]);

  const tasksByStatus = useMemo(() => {
    return statusColumns.reduce<Record<TaskStatus, Task[]>>(
      (groups, column) => {
        groups[column.id] = filteredTasks.filter((task) => task.status === column.id);
        return groups;
      },
      {
        BACKLOG: [],
        TODO: [],
        IN_PROGRESS: [],
        REVIEW: [],
        DONE: [],
      },
    );
  }, [filteredTasks]);

  const completedCount = tasks.filter((task) => task.status === 'DONE').length;
  const urgentCount = tasks.filter((task) => task.priority === 'URGENT').length;
  const progress = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  function handleDragStart(event: DragStartEvent) {
    const task = event.active.data.current?.task as Task | undefined;
    setActiveTask(task ?? null);
  }

  async function handleDragEnd(event: DragEndEvent) {
    const task = event.active.data.current?.task as Task | undefined;
    const nextStatus = event.over?.id as TaskStatus | undefined;
    setActiveTask(null);

    if (!task || !nextStatus || task.status === nextStatus) {
      return;
    }

    const previousTasks = tasks;
    setTasks((currentTasks) =>
      currentTasks.map((currentTask) =>
        currentTask.id === task.id ? { ...currentTask, status: nextStatus } : currentTask,
      ),
    );
    setError(null);

    try {
      const response = await fetch(`${API_URL}/tasks/${task.id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });

      if (!response.ok) {
        throw new Error('Status update failed.');
      }

      const updatedTask = (await response.json()) as Task;
      setTasks((currentTasks) =>
        currentTasks.map((currentTask) => (currentTask.id === updatedTask.id ? updatedTask : currentTask)),
      );
    } catch (updateError) {
      setTasks(previousTasks);
      setError(updateError instanceof Error ? updateError.message : 'Status update failed.');
    }
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedProjectId || !newTask.title.trim() || !newTask.assignee.trim()) {
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const response = await fetch(`${API_URL}/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTask.title.trim(),
          description: 'Created from the project dashboard.',
          assignee: newTask.assignee.trim(),
          dueDate: newTask.dueDate || undefined,
          priority: newTask.priority,
          status: 'TODO',
          projectId: selectedProjectId,
        }),
      });

      if (!response.ok) {
        throw new Error('Unable to create task.');
      }

      const createdTask = (await response.json()) as Task;
      setTasks((currentTasks) => [createdTask, ...currentTasks]);
      setNewTask({ title: '', assignee: '', dueDate: '', priority: 'MEDIUM' });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Unable to create task.');
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f5f7] text-slate-950">
      <div className="flex min-h-screen flex-col lg:flex-row">
        <aside className="border-b border-slate-200 bg-white lg:min-h-screen lg:w-72 lg:border-b-0 lg:border-r">
          <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-950 text-sm font-semibold text-white">
              KB
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Kanban</p>
              <p className="truncate text-xs text-slate-500">Project operations</p>
            </div>
          </div>

          <nav className="flex gap-2 overflow-x-auto px-4 py-4 lg:block lg:space-y-2 lg:overflow-visible">
            {loadingProjects ? (
              <SidebarSkeleton />
            ) : (
              projects.map((project) => (
                <button
                  key={project.id}
                  onClick={() => setSelectedProjectId(project.id)}
                  className={`flex min-w-64 items-center gap-3 rounded-md border px-3 py-3 text-left transition lg:w-full lg:min-w-0 ${
                    selectedProjectId === project.id
                      ? 'border-slate-300 bg-slate-100'
                      : 'border-transparent hover:border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: project.color }}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{project.name}</span>
                    <span className="block truncate text-xs text-slate-500">{project.taskCount} tasks</span>
                  </span>
                </button>
              ))
            )}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span
                    className="h-4 w-4 rounded-sm"
                    style={{ backgroundColor: selectedProject?.color ?? '#111827' }}
                    aria-hidden="true"
                  />
                  <h1 className="truncate text-xl font-semibold tracking-normal sm:text-2xl">
                    {selectedProject?.name ?? 'Project Dashboard'}
                  </h1>
                </div>
                <p className="mt-1 max-w-2xl truncate text-sm text-slate-500">
                  {selectedProject?.description ?? 'No project selected'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 sm:min-w-[420px]">
                <Metric label="Tasks" value={tasks.length.toString()} />
                <Metric label="Urgent" value={urgentCount.toString()} />
                <Metric label="Done" value={`${progress}%`} />
              </div>
            </div>

            <div className="mt-4 grid gap-3 xl:grid-cols-[minmax(280px,1fr)_minmax(580px,auto)] xl:items-center">
              <label className="relative block">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500"
                  placeholder="Search tasks"
                />
              </label>

              <form onSubmit={handleCreateTask} className="grid gap-2 sm:grid-cols-[minmax(160px,1fr)_140px_140px_116px_40px]">
                <input
                  value={newTask.title}
                  onChange={(event) => setNewTask((current) => ({ ...current, title: event.target.value }))}
                  className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500"
                  placeholder="Task title"
                />
                <input
                  value={newTask.assignee}
                  onChange={(event) => setNewTask((current) => ({ ...current, assignee: event.target.value }))}
                  className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-slate-500"
                  placeholder="Assignee"
                />
                <input
                  type="date"
                  value={newTask.dueDate}
                  onChange={(event) => setNewTask((current) => ({ ...current, dueDate: event.target.value }))}
                  className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-slate-500"
                />
                <select
                  value={newTask.priority}
                  onChange={(event) =>
                    setNewTask((current) => ({ ...current, priority: event.target.value as TaskPriority }))
                  }
                  className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-slate-500"
                >
                  {priorityOptions.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  disabled={creating || !selectedProjectId}
                  className="flex h-10 w-10 items-center justify-center rounded-md bg-slate-950 text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                  aria-label="Create task"
                >
                  {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                </button>
              </form>
            </div>
          </header>

          {error ? (
            <div className="mx-4 mt-4 flex items-center gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:mx-6">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span className="min-w-0 truncate">{error}</span>
            </div>
          ) : null}

          <section className="p-4 sm:p-6">
            {loadingTasks ? (
              <BoardSkeleton />
            ) : tasks.length === 0 && !error ? (
              <EmptyBoard />
            ) : (
              <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
                <div className="overflow-x-auto pb-3">
                  <div className="grid min-w-[1120px] grid-cols-5 gap-3">
                    {statusColumns.map((column) => (
                      <KanbanColumn key={column.id} status={column.id} title={column.label} tasks={tasksByStatus[column.id]} />
                    ))}
                  </div>
                </div>
                <DragOverlay>{activeTask ? <TaskCard task={activeTask} dragging /> : null}</DragOverlay>
              </DndContext>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function KanbanColumn({ status, title, tasks }: { status: TaskStatus; title: string; tasks: Task[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const Icon = statusColumns.find((column) => column.id === status)?.icon ?? CircleDashed;

  return (
    <div
      ref={setNodeRef}
      className={`min-h-[620px] rounded-md border bg-white transition ${
        isOver ? 'border-slate-500 shadow-sm' : 'border-slate-200'
      }`}
    >
      <div className="flex h-12 items-center justify-between border-b border-slate-200 px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Icon className="h-4 w-4 shrink-0 text-slate-500" />
          <h2 className="truncate text-sm font-semibold">{title}</h2>
        </div>
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-500">
          {tasks.length}
        </span>
      </div>

      <div className="space-y-2 p-2">
        {tasks.length ? (
          tasks.map((task) => <DraggableTask key={task.id} task={task} />)
        ) : (
          <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-slate-200 text-sm text-slate-400">
            Empty
          </div>
        )}
      </div>
    </div>
  );
}

function DraggableTask({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: task.id,
    data: { task },
  });

  const style: CSSProperties = {
    transform: transform ? `translate3d(${transform.x}px, ${transform.y}px, 0)` : undefined,
  };

  return (
    <div ref={setNodeRef} style={style} {...listeners} {...attributes} className={isDragging ? 'opacity-40' : undefined}>
      <TaskCard task={task} />
    </div>
  );
}

function TaskCard({ task, dragging = false }: { task: Task; dragging?: boolean }) {
  return (
    <article
      className={`cursor-grab rounded-md border border-slate-200 bg-white p-3 shadow-sm active:cursor-grabbing ${
        dragging ? 'w-56 rotate-1 shadow-lg' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 break-words text-sm font-semibold leading-5">{task.title}</h3>
        <span className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${priorityClasses[task.priority]}`}>
          {task.priority}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 break-words text-xs leading-5 text-slate-500">{task.description}</p>
      <div className="mt-3 grid gap-2 text-xs text-slate-500">
        <div className="flex min-w-0 items-center gap-2">
          <UserRound className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{task.assignee}</span>
        </div>
        <div className="flex min-w-0 items-center gap-2">
          <CalendarDays className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{formatDueDate(task.dueDate)}</span>
        </div>
      </div>
    </article>
  );
}

function SidebarSkeleton() {
  return (
    <div className="flex gap-2 lg:block lg:space-y-2">
      {[0, 1, 2].map((item) => (
        <div key={item} className="h-[66px] min-w-64 rounded-md bg-slate-100 lg:min-w-0" />
      ))}
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="overflow-x-auto pb-3">
      <div className="grid min-w-[1120px] grid-cols-5 gap-3">
        {[0, 1, 2, 3, 4].map((column) => (
          <div key={column} className="min-h-[620px] rounded-md border border-slate-200 bg-white p-2">
            <div className="mb-3 h-7 rounded bg-slate-100" />
            {[0, 1, 2].map((card) => (
              <div key={card} className="mb-2 h-28 rounded-md bg-slate-100" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyBoard() {
  return (
    <div className="flex min-h-[420px] items-center justify-center rounded-md border border-dashed border-slate-300 bg-white">
      <div className="text-center">
        <p className="text-sm font-semibold text-slate-700">No tasks</p>
        <p className="mt-1 text-sm text-slate-500">Create the first task from the toolbar.</p>
      </div>
    </div>
  );
}

function formatDueDate(dueDate: string | null) {
  if (!dueDate) {
    return 'No date';
  }

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
  }).format(new Date(dueDate));
}
