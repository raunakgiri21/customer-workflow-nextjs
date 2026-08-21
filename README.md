# Customer Application & Workflow Management System

A full-stack application for managing customer applications through an operational workflow.

The system supports customer management, application assignment, work items, role-based access control, activity history, and synchronization of completed applications with an external system.

## 1. About the Application

Applications move through a controlled workflow:

```text
NEW
  ↓
WAITING_FOR_INFORMATION
  ↓
IN_PROGRESS
  ↓
UNDER_REVIEW
  ↓
COMPLETED
```

Applications can contain multiple work items. Work items are assigned to executives and tracked independently.

Once an application is completed, it becomes immutable. It can no longer be reassigned or modified, and new work items cannot be added.

Completed applications can be synchronized with the external system.

## 2. How to Run

### Prerequisites

- Node.js
- npm
- PostgreSQL

### Install

```bash
git clone <repository-url>
cd <repository-directory>
npm install
```

### Environment Variables

Create a `.env` file in the project root:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/application_db"
JWT_SECRET="your-secret-key"
```

### Database

PostgreSQL can be run locally or through Docker.

#### Docker

If using Docker, start PostgreSQL with the project's Docker Compose configuration:

```bash
docker compose up -d
```

Check running containers:

```bash
docker compose ps
```

View PostgreSQL logs:

```bash
docker compose logs postgres
```

Stop the services:

```bash
docker compose down
```

If your compose service has a different name, use the service name defined in `docker-compose.yml`.

Make sure `DATABASE_URL` in `.env` matches the PostgreSQL connection exposed by Docker.

#### Prisma

Run migrations:

```bash
npx prisma migrate dev
```

Generate the Prisma client:

```bash
npx prisma generate
```

To inspect the database using Prisma Studio:

```bash
npx prisma studio
```

### Seed Data

The project includes seed data for testing the application with sample users, teams, customers, applications, and related records.

Run the seed script using:

```bash
npx prisma db seed
```

If you need to reset the development database and run migrations plus the seed again:

```bash
npx prisma migrate reset
```

> `prisma migrate reset` deletes the development database data, so use it only when resetting local development data is intended.

The seeded users can be used to test the different RBAC roles.

### Start

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

The `/` route redirects to `/dashboard`.

## 3. Tech Stack

- Next.js
- React
- TypeScript
- Node.js
- PostgreSQL
- Prisma
- Zod
- Axios
- Redux Toolkit
- Tailwind CSS

The frontend and backend are implemented in the same Next.js application to keep the assessment simple and avoid unnecessary infrastructure.

## 4. Architecture

```text
Browser
  ↓
Next.js / React
  ↓
Next.js API Route Handlers
  ↓
Prisma
  ↓
PostgreSQL
```

The API handles authentication, authorization, validation, application management, work items, activities, and external synchronization.

Redux Toolkit is used for shared application/auth state, while local React state is used for page-specific UI state.

## 5. Data Model

Main entities:

- **User** — authenticated system user with a role and optional team.
- **Team** — groups managers and executives.
- **Customer** — customer information; a customer can have multiple applications.
- **Application** — customer application with status, priority, assignment, and version.
- **WorkItem** — individual work associated with an application.
- **Activity** — history of important application events.
- **Sync** — synchronization state and retry information for an application.

Relationship:

```text
Customer
  ↓
Application
  ├── Work Items
  ├── Activities
  └── Sync
```

## 6. Authentication & RBAC

The application has three roles:

### Admin

- Broad access to customers and applications.
- Can assign applications across teams.
- Can assign work items to executives across teams.

### Manager

- Accesses applications handled by their team.
- Can assign/reassign applications within their team.
- Can assign work items to executives within their team.

### Executive

- Processes assigned applications and work items.
- Cannot assign or reassign applications.
- Cannot modify applications outside their permitted responsibilities.

Authorization is enforced on the backend. The UI also hides actions that are not available to the current user.

## 7. Application & Work Item Rules

Applications support:

- Creation
- Assignment/reassignment
- Status updates
- Priority updates
- Search and filtering
- Activity history

Work items support:

- Creation
- Assignment
- Status updates
- Completion

Work items are only markable as `COMPLETED`. Once completed, they cannot be reopened or moved back to another status.

A work item must have an assignee when created.

When an application reaches `COMPLETED`, it becomes immutable:

- No application reassignment
- No application updates
- No new work items
- No work-item modifications

## 8. Concurrency Protection

Application updates use optimistic concurrency control through an application version.

If two users edit the same application, an update using an outdated version is rejected with `409 Conflict` instead of silently overwriting the newer change.

## 9. External Synchronization

Only completed applications can be synchronized.

```text
COMPLETED
   ↓
PENDING
   ↓
SYNCED
```

If synchronization fails:

```text
PENDING
   ↓
FAILED
   ↓
Retry
   ↓
SYNCED
```

The sync record tracks:

- Status
- Number of attempts
- Last attempt time
- Last error
- External ID

The external service is simulated through a mock API for the assessment.

### Duplicate Synchronization

If an application is already `SYNCED`, it is not sent to the external system again. This prevents duplicate external records.

## 10. Testing External Synchronization

The application includes a mock external synchronization endpoint.

To test the successful flow:

1. Create an application.
2. Add and complete its work items.
3. Move the application to `COMPLETED`.
4. Open the application details page.
5. Click **Sync Application**.
6. The sync status should become `SYNCED`.

To test failure and retry:

1. Temporarily change the mock external API URL in the synchronization service at [src/lib/sync.ts](src/lib/sync.ts#L86) to an invalid endpoint.
2. Attempt to synchronize a completed application.
3. The sync status should become `FAILED` and the error should be recorded.
4. Restore the correct mock endpoint.
5. Click **Retry Sync**.
6. The sync should become `SYNCED` and the attempt count should increase.

To test duplicate synchronization, try syncing an application that is already `SYNCED`. The existing synchronization record and external ID are reused and the external system is not called again.

## 11. Assumptions & Trade-offs

- Completed applications are immutable to keep synchronized data consistent.
- Application assignment and work-item assignment are independent. Reassigning an application does not automatically reassign its existing work items.
- External synchronization is implemented synchronously for the scope of the assessment.
- A production implementation could move synchronization to a background queue with exponential retry and monitoring.

## 12. AI & Development Tools

AI assistance was used during development for:

- Debugging
- Reviewing implementation approaches
- RBAC and workflow reasoning
- Edge-case analysis
- Documentation

Development tools included VS Code, Node.js, npm, Git, PostgreSQL, and Prisma.
