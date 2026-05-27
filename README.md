# Kanban

Full-stack Kanban MVP with React, Vite, Tailwind CSS, NestJS, Prisma, PostgreSQL, and Compose.

## Run With Podman

```bash
podman compose up --build
```

The compose bind mounts use `:Z` so rootless Podman can read the project files on SELinux systems.

App URLs:

- Frontend: http://localhost:5173
- Backend: http://localhost:3000
- Health: http://localhost:3000/health
