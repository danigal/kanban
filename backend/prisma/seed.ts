import { PrismaClient, TaskPriority, TaskStatus } from '@prisma/client';

const prisma = new PrismaClient();

const daysFromNow = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
};

async function main() {
  const existingProjects = await prisma.project.count();

  if (existingProjects > 0) {
    console.log('Seed skipped because projects already exist.');
    return;
  }

  const launch = await prisma.project.create({
    data: {
      name: 'Launch Pipeline',
      description: 'Coordinate release work for the customer-facing kanban experience.',
      color: '#2563eb',
      tasks: {
        create: [
          {
            title: 'Draft onboarding checklist',
            description: 'Convert discovery notes into the first-run task checklist.',
            status: TaskStatus.BACKLOG,
            priority: TaskPriority.MEDIUM,
            assignee: 'Maya Chen',
            dueDate: daysFromNow(9),
          },
          {
            title: 'Wire status update endpoint',
            description: 'Persist drag-and-drop moves from the board.',
            status: TaskStatus.TODO,
            priority: TaskPriority.HIGH,
            assignee: 'Leo Martin',
            dueDate: daysFromNow(3),
          },
          {
            title: 'Polish kanban card density',
            description: 'Tune spacing and metadata presentation for daily use.',
            status: TaskStatus.IN_PROGRESS,
            priority: TaskPriority.HIGH,
            assignee: 'Amara Singh',
            dueDate: daysFromNow(2),
          },
          {
            title: 'Review seeded project data',
            description: 'Make the dashboard feel real on first boot.',
            status: TaskStatus.REVIEW,
            priority: TaskPriority.LOW,
            assignee: 'Noah Patel',
            dueDate: daysFromNow(1),
          },
          {
            title: 'Confirm Docker health checks',
            description: 'Verify services wait for Postgres before API boot.',
            status: TaskStatus.DONE,
            priority: TaskPriority.MEDIUM,
            assignee: 'Iris Walker',
            dueDate: daysFromNow(-1),
          },
        ],
      },
    },
  });

  await prisma.project.create({
    data: {
      name: 'Growth Experiments',
      description: 'Track product-led acquisition experiments and activation work.',
      color: '#059669',
      tasks: {
        create: [
          {
            title: 'Define activation metric',
            description: 'Align dashboard metrics with the first successful project action.',
            status: TaskStatus.TODO,
            priority: TaskPriority.URGENT,
            assignee: 'Elena Rossi',
            dueDate: daysFromNow(4),
          },
          {
            title: 'Segment trial projects',
            description: 'Group early customers by workflow complexity.',
            status: TaskStatus.IN_PROGRESS,
            priority: TaskPriority.MEDIUM,
            assignee: 'Sam Rivera',
            dueDate: daysFromNow(7),
          },
        ],
      },
    },
  });

  await prisma.project.create({
    data: {
      name: 'Operations Backlog',
      description: 'Internal reliability and workflow improvements.',
      color: '#7c3aed',
      tasks: {
        create: [
          {
            title: 'Document environment variables',
            description: 'Keep local and Docker setup paths aligned.',
            status: TaskStatus.DONE,
            priority: TaskPriority.LOW,
            assignee: 'Maya Chen',
            dueDate: daysFromNow(-3),
          },
        ],
      },
    },
  });

  console.log(`Seeded projects. Primary project: ${launch.name}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
