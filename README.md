# SmartHelpDesk

SmartHelpDesk is a role-based IT service desk application for managing support tickets, organizational assets, service requests, approvals, and internal knowledge. It combines a React/Vite web client with a Node.js/Express API backed by PostgreSQL and Sequelize.

> **Project status:** The frontend lint/build, server JavaScript syntax checks, and several API/service smoke checks have passed during development. A live PostgreSQL migration, authenticated database-backed end-to-end testing, and production deployment have not yet been performed. See [Testing and verification](#testing-and-verification).

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Requirements](#requirements)
- [Local setup](#local-setup)
- [Employee registration and administrator approval](#employee-registration-and-administrator-approval)
- [Roles and access](#roles-and-access)
- [API overview](#api-overview)
- [SLA behavior](#sla-behavior)
- [Environment variables](#environment-variables)
- [Testing and verification](#testing-and-verification)
- [Postman collection](#postman-collection)
- [Security and deployment notes](#security-and-deployment-notes)
- [Repository structure](#repository-structure)

## Features

### Support tickets

- Create, view, update, assign, and transition tickets through role-protected workflows.
- Filter and search visible tickets.
- Add public replies and support-only internal notes.
- Upload and download ticket attachments.
- Preserve assignment and status history.
- Link tickets to existing assets.
- Track configurable response and resolution targets, overdue escalation history, and requester satisfaction.

### Asset and license management

- Maintain asset categories and hardware/software inventory.
- Track asset tags, serial numbers, QR lookup identifiers, purchase details, warranty expiry, and lifecycle status.
- Assign assets to employees and keep return/assignment history.
- Record maintenance and lifecycle history.
- Track software license seat capacity, expiry, and employee allocations.

### Requests, approvals, and knowledge

- Create and track equipment/software service requests.
- Approve or reject requests with a recorded decision history.
- Browse, search, filter, and suggest published knowledge articles.
- Manage knowledge categories and articles with the existing authorization rules.
- Use a rule-based support chatbot.

### Reporting, notifications, and administration

- Role-scoped dashboards and notifications.
- Technician productivity, ticket aging, SLA compliance, recurring-failure, and customer-satisfaction reports.
- CSV report output where supported.
- Administrator-only audit log viewing. Audit events are written by the server, sensitive-key values are redacted, and the API exposes no audit update/delete operations.

## Technology stack

| Area | Technologies |
|---|---|
| Frontend | React, JavaScript, Vite, React Router, Axios, Recharts |
| Backend | Node.js, Express.js, CommonJS |
| Database | PostgreSQL |
| ORM | Sequelize |
| Authentication | JWT and bcrypt |
| Validation | Joi |
| Uploads | Multer |
| HTTP security | Helmet and CORS |

## Architecture

```text
React pages and components
          |
Frontend API service modules (Axios)
          | HTTP + bearer JWT
Express routes
  -> authentication and role middleware
  -> Joi validation
  -> controllers (HTTP request/response)
  -> services (business rules and transactions)
  -> Sequelize models and associations
          |
      PostgreSQL
```

The browser client is in `client/`. The API is in `server/`. The server starts in `server/server.js`, mounts routes in `server/app.js`, and uses service/controller/route/validator modules. Sequelize model definitions and associations are in `server/models/`.

## Requirements

- Node.js compatible with the installed Vite 8 release (Node.js 20.19+ or 22.12+ recommended).
- npm.
- PostgreSQL.
- Git.

## Local setup

### 1. Get the project

```powershell
git clone https://github.com/hasham-mustafa/Smart_Help_Desk.git
cd Smart_Help_Desk
```

If you already have the repository, open a terminal at its root.

### 2. Create a PostgreSQL database

Create a database for local development, for example `smart_helpdesk`. The database username and password are your own PostgreSQL credentials; do not copy credentials from someone else's environment.

### 3. Configure the backend

Create `server/.env` (this file is ignored by Git) and set values for your own machine:

```env
DB_NAME=smart_helpdesk
DB_USER=your_postgres_user
DB_PASSWORD=your_postgres_password
DB_HOST=localhost
DB_PORT=5432
JWT_SECRET=replace_with_a_private_random_value
JWT_EXPIRES_IN=1h
PORT=5000
CORS_ORIGINS=http://localhost:5173
SLA_ESCALATION_INTERVAL_MS=60000
```

Generate a private JWT secret locally in PowerShell:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Do not commit `server/.env`, database credentials, tokens, or real passwords.

### 4. Install dependencies, prepare the schema, and start the API

```powershell
cd server
npm install
npm run db:sync
npm run db:migrate
npm run db:seed:roles
npm run dev
```

The API listens on `http://localhost:5000` by default. Check `http://localhost:5000/api/health` for the health response.

`db:sync` calls Sequelize `sync()` without `alter` or `force`: it can create missing tables, but it does not replace reviewed migrations for changes to existing tables. `20261226130000-add-ticket-response-due-at.js` adds the response deadline column and backfills missing SLA deadlines where a matching active policy exists. `20261226180000-add-user-registration-status.js` adds the account approval status; existing accounts default to Approved. Apply migrations against the intended database only after reviewing and backing it up. Do not use destructive schema commands on a database with data.

### 5. Start the frontend

Open a second PowerShell terminal at the repository root:

```powershell
cd client
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`). In development, Vite proxies `/api` requests to `http://localhost:5000`; override this with `VITE_API_PROXY_TARGET` if needed. For a deployed frontend, configure `VITE_API_BASE_URL` to the API origin.

## Employee registration and administrator approval

Employees can request accounts themselves from the frontend's **Request access** link or directly at `/signup`. The form submits to `POST /api/auth/register`. Every self-registered account receives the `Employee` role and starts with `registrationStatus: Pending`; pending users cannot sign in.

Example API request (the frontend form sends the same fields):

```http
POST http://localhost:5000/api/auth/register
Content-Type: application/json

{
  "fullName": "Example User",
  "email": "user@example.test",
  "password": "ChooseYourOwnStrongPassword1!",
  "phone": ""
}
```

The password must have at least 8 characters and contain an uppercase letter, a lowercase letter, a digit, and a special character. The API accepts `fullName`, `email`, `password`, and optional `phone`; it never accepts a role in the registration body.

An existing Admin signs in and opens **Pending registrations** (or `GET /api/users/pending-registrations`). The Admin reviews an account and uses **Approve** (or `PATCH /api/users/:id/approve`). The account remains an Employee, but can sign in after approval. Applicants are not emailed when approved; they should return to the sign-in page after their administrator confirms approval. `registrationStatus` is separate from `isActive`, so deactivated approved accounts remain disabled.

The database migration adds the approval field and defaults existing accounts to Approved. Apply `npm run db:migrate` before deploying the new code to an existing database. The migration is safe when `db:sync` has already created the new column, and it refuses rollback while Pending registrations exist.

### Initial Admin and role assignment

The first Admin must be provisioned by a trusted database administrator because no Admin exists yet to approve that account. Run `npm run db:seed:roles` from `server`, register the account through `/signup`, then in pgAdmin Query Tool assign it the `Admin` role and approve it in one transaction. Replace the email below:

```sql
BEGIN;

INSERT INTO user_roles (user_id, role_id, created_at, updated_at)
SELECT u.id, r.id, NOW(), NOW()
FROM users AS u
CROSS JOIN roles AS r
WHERE u.email = 'admin@example.test'
  AND r.name = 'Admin'
ON CONFLICT (user_id, role_id) DO NOTHING;

UPDATE users AS u
SET registration_status = 'Approved'
WHERE u.email = 'admin@example.test'
  AND EXISTS (
    SELECT 1
    FROM user_roles AS ur
    JOIN roles AS admin_role ON admin_role.id = ur.role_id
    WHERE ur.user_id = u.id
      AND admin_role.name = 'Admin'
  );

DELETE FROM user_roles AS employee_link
USING users AS u, roles AS employee_role
WHERE employee_link.user_id = u.id
  AND employee_link.role_id = employee_role.id
  AND u.email = 'admin@example.test'
  AND employee_role.name = 'Employee'
  AND EXISTS (
    SELECT 1
    FROM user_roles AS admin_link
    JOIN roles AS admin_role ON admin_role.id = admin_link.role_id
    WHERE admin_link.user_id = u.id
      AND admin_role.name = 'Admin'
  );

SELECT u.email, u.registration_status, r.name AS role
FROM users AS u
JOIN user_roles AS ur ON ur.user_id = u.id
JOIN roles AS r ON r.id = ur.role_id
WHERE u.email = 'admin@example.test';
```

Commit only if the result shows the expected email, `Approved` status, and `Admin` role; otherwise run `ROLLBACK;`. Keep the initial Admin account and database credentials secure.

The seeded roles are `Employee`, `Technician`, `Team Lead`, `Asset Manager`, and `Admin`. After signing in as an Admin, open **Staff and departments** in the sidebar (route `/staff-management`) to create departments and assign approved staff.

To confirm role names and account details:

```sql
SELECT id, full_name, email
FROM users
WHERE email = 'employee@example.test';

SELECT id, name
FROM roles
ORDER BY id;
```

Choose one role for each staff member. Saving replaces all of that user's existing role assignments with the selected role; the Admin may assign any existing role, including `Admin`. Choose **No department** to clear the department assignment. Pending registrations must first be approved from **Pending registrations**.

The Admin screen uses these protected endpoints. Each requires a valid JWT and the `Admin` role:

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/users/management-options` | Load available roles and active departments. |
| `POST` | `/api/users/departments` | Create a department. |
| `PATCH` | `/api/users/:id/role-and-department` | Replace a user's role assignment and set or clear their department. |

Create department request:

```json
{
  "name": "IT Support",
  "description": "Internal helpdesk team"
}
```

Assign role and department request (use IDs returned by the management-options endpoint; `departmentId: null` clears the assignment):

```json
{
  "roleId": 2,
  "departmentId": 3
}
```

## Roles and access

| Role | Main responsibilities |
|---|---|
| `Employee` | Create tickets and service requests, view permitted own records, and submit satisfaction for their resolved/closed tickets. |
| `Technician` | Work tickets assigned to them, add support responses, and access permitted technician reporting. |
| `Team Lead` | Manage permitted team ticket assignments and access team-scoped support reports. |
| `Asset Manager` | Manage assets, asset assignments, maintenance, software licenses, and authorized service-request approvals. |
| `Admin` | System administration, employee approval and role/department management, SLA policy management, broad report access, and audit-log access. |

The client uses roles to show appropriate navigation, but the API also checks authentication, role, record ownership, and team scope. Frontend visibility is not a substitute for server-side authorization.

## API overview

API base URL in local development: `http://localhost:5000`. Protected operations use:

```http
Authorization: Bearer <JWT>
```

| API group | Base path | Capabilities |
|---|---|---|
| Health and authentication | `/api/health`, `/api/auth` | Health check, register, login, and authenticated current-user lookup. |
| Tickets and categories | `/api/tickets`, `/api/ticket-categories` | Ticket CRUD/workflows, comments, assignment, attachments, history, linked asset, and satisfaction submission. |
| Users and support teams | `/api/users`, `/api/support-teams` | User lookup; Admin-only pending registrations/approval and staff role/department management; support-team data subject to authorization. |
| Assets | `/api/assets`, `/api/asset-categories`, `/api/asset-assignments`, `/api/asset-maintenance`, `/api/software-licenses` | Inventory, categories, identifier lookup, ticket links, assignments, maintenance, license capacity, and allocation history. |
| Requests and approvals | `/api/service-requests`, `/api/approvals` | Request lifecycle, approver decisions, and approval history. |
| Knowledge and chatbot | `/api/knowledge-categories`, `/api/knowledge-articles`, `/api/chatbot` | Published knowledge, authorized article/category management, search/suggestions, and rule-based help. |
| Notifications | `/api/notifications` | List notifications and mark them read. |
| SLA and reports | `/api/sla-policies`, `/api/reports` | Admin-configured SLA policies and role-scoped operational reports. |
| Audit logs | `/api/audit-logs` | Read-only, Admin-only audit event listing and detail. |

The API returns JSON with `success` and a resource or message. Validation and authorization failures use appropriate 4xx responses; unexpected server errors are handled centrally.

## SLA behavior

- Policies are configured by ticket category and priority. Response/resolution durations are expressed in calendar minutes.
- A new ticket gets deadlines only when an active matching policy exists. No default target is invented for unconfigured categories/priorities.
- Policy edits affect future ticket deadline calculation; existing ticket deadlines are not silently rewritten.
- The first public response from support staff records `firstResponseAt`; an internal note does not count as a public response.
- The escalation job runs every 60 seconds by default. Set `SLA_ESCALATION_INTERVAL_MS` to change the interval; the job uses existing ticket escalation records and avoids duplicate concurrent processing.

## Environment variables

| Variable | Required | Description |
|---|---:|---|
| `DB_NAME` | Yes | PostgreSQL database name. |
| `DB_USER` | Yes | PostgreSQL username. |
| `DB_PASSWORD` | Yes | PostgreSQL password. |
| `DB_HOST` | Yes | PostgreSQL host. |
| `DB_PORT` | Yes | PostgreSQL port (commonly `5432`). |
| `JWT_SECRET` | Yes | Private secret used to sign access tokens. |
| `JWT_EXPIRES_IN` | No | JWT lifetime; defaults to `1h`. |
| `PORT` | No | API port; defaults to `5000`. |
| `CORS_ORIGINS` | Production recommended | Comma-separated exact browser origins allowed by CORS. If unset, permissive local-development behavior is retained. |
| `SLA_ESCALATION_INTERVAL_MS` | No | Escalation job interval; defaults to `60000` milliseconds. |
| `VITE_API_PROXY_TARGET` | No | Development Vite proxy target; defaults to `http://localhost:5000`. |
| `VITE_API_BASE_URL` | Deployment as needed | API base URL used by the built client. Never put secrets in frontend variables. |

## Testing and verification

Frontend commands (run from `client`):

```powershell
npm run lint
npm run build
```

Server JavaScript syntax checks can be run from the repository root:

```powershell
Get-ChildItem server -Recurse -File -Filter *.js |
  Where-Object { $_.FullName -notmatch '\\node_modules\\|\\.git\\' } |
  ForEach-Object { node --check $_.FullName }
```

The server package currently does not define an `npm test` script. During development, frontend lint/build, server syntax checks, health/authentication smoke checks, CORS allowlist checks, Joi filter validation, and mocked audit service checks passed. These checks do not replace authenticated PostgreSQL-backed endpoint tests.

## Postman collection

Import [`server/postman/SmartHelpDesk-Day5.postman_collection.json`](server/postman/SmartHelpDesk-Day5.postman_collection.json) into Postman. Fill its blank collection variables with local test account values and IDs. It includes login, SLA policy, ticket/survey, reports, and audit-log requests. Use an Employee account as the ticket requester and an Admin account for the protected administration requests. The SLA policy create request may conflict if that category/priority pair already has a policy; reuse or update the existing policy instead.

The collection contains variable placeholders only. Do not save real passwords or bearer tokens in a collection that will be pushed to a public repository.

## Security and deployment notes

- Use HTTPS for deployed frontend/API traffic and a strong, private `JWT_SECRET`.
- Configure `CORS_ORIGINS` to the production frontend origin(s); do not rely on the permissive unset fallback in production.
- `/signup` is intentionally public but only creates Pending Employee accounts. Add request rate limiting and, if appropriate for the organization, company-email verification before exposing the service broadly; these protections are not currently implemented.
- Keep database secrets and user credentials out of Git and frontend build variables.
- Back up PostgreSQL and review migrations before applying them. The response deadline migration includes a guarded rollback that refuses to drop the column after deadline values have been stored.
- Do not use `sequelize.sync({ alter: true })` or `force: true`; neither is used by this project.
- Configure persistent, access-controlled storage for uploaded files in a deployed environment, and verify database backups, logs, health checks, and shutdown behavior.
- A production deployment and live database migration have not been performed as part of this repository work.

## Repository structure

```text
Smart_Help_Desk/
|-- client/
|   |-- src/
|   |   |-- components/       # Reusable UI
|   |   |-- context/          # Authentication/session state
|   |   |-- layouts/          # Shared application shell
|   |   |-- pages/            # Role-aware screens
|   |   |-- routes/           # Frontend route protection
|   |   |-- services/         # API calls
|   |-- package.json
|   |-- vite.config.js
|-- server/
|   |-- config/               # Sequelize configuration
|   |-- controllers/          # HTTP handlers
|   |-- middlewares/          # Authentication and uploads
|   |-- migrations/           # Database migrations
|   |-- models/               # Sequelize models and associations
|   |-- postman/              # Secret-free API collection
|   |-- routes/               # Express routes
|   |-- services/             # Business rules and database workflows
|   |-- validators/           # Joi schemas
|   |-- app.js
|   |-- server.js
|   |-- package.json
|-- README.md
```
