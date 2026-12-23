# TaskFlow

A full-stack personal task management web application inspired by Google Tasks, built with **React (Vite)**, **Node.js / Express**, and **MySQL 8+**.

---

## Features

- **Google Tasks-Inspired UI**: Clean white and soft-slate interface with Google Blue (`#1a73e8`) accents, rounded task cards, subtle elevation shadows, and responsive navigation (fixed sidebar on desktop, slide-out drawer on mobile).
- **JWT Authentication & Remember Me**:
  - Register and sign in securely with `bcryptjs` password hashing and JSON Web Tokens.
  - **Remember Me** persists the token in `localStorage` with a `30d` JWT expiration; when unchecked, it uses `sessionStorage` with a `24h` JWT expiration.
  - Automatic session restoration via `GET /api/auth/me`.
- **MySQL 8+ Persistence**: Relational schema (`users` and `tasks` tables) with foreign-key cascading deletes, indexes on `user_id`, `status`, and `due_date`, and strict per-user data isolation.
- **Full Task CRUD**: Create, edit, quick-complete/reopen, and delete tasks (with a confirmation dialog), plus an Undo toast notification when completing a task.
- **Smart Views (Tabs)**:
  - **My Tasks**: Active tasks (`Pending` and `In Progress`), or `Completed` when filtered explicitly.
  - **Today**: Active tasks due on the client's local calendar date.
  - **Upcoming**: Active tasks scheduled for future dates.
  - **Completed**: Completed tasks with one-click reopen support.
- **Search, Filter & Sort**: Search by task title, filter by status (`Pending`, `In Progress`, `Completed`) and priority (`Low`, `Medium`, `High`), and sort by due date (`due_date_asc`, `due_date_desc`), creation date (`created_desc`), or priority (`priority_desc`).
- **Overdue Highlighting**: Incomplete tasks whose local due date/time has passed are highlighted in red.
- **Dashboard Summary Stats**: Real-time counts for Total, Pending, In Progress, and Completed tasks.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 5, React Router DOM 6, Axios, Lucide React |
| **Backend** | Node.js, Express 4, `mysql2`, `jsonwebtoken`, `bcryptjs`, `cors`, `dotenv` |
| **Database** | MySQL 8+ (`InnoDB`, `utf8mb4_unicode_ci`) |

---

## Folder Structure

```text
taskflow/
├── README.md
├── database/
│   ├── schema.sql                  # Database, tables (users, tasks), FK & indexes
│   └── seed.sql                    # Idempotent demo user & 7 sample tasks
├── backend/
│   ├── .env                        # Local backend environment variables
│   ├── .env.example                # Environment variable template
│   ├── package.json                # Backend dependencies & npm scripts
│   ├── server.js                   # Express app entry point & startup DB init
│   ├── config/
│   │   └── db.js                   # mysql2/promise pool & idempotent initDatabase()
│   ├── controllers/
│   │   ├── authController.js       # Register, login, and current-user handlers
│   │   └── taskController.js       # User-scoped task CRUD & stats handlers
│   ├── middleware/
│   │   ├── authMiddleware.js       # Bearer JWT verification
│   │   └── errorMiddleware.js      # 404 & global error handler
│   ├── models/
│   │   ├── taskModel.js            # Parameterized SQL queries for tasks & stats
│   │   └── userModel.js            # Parameterized SQL queries for users
│   ├── routes/
│   │   ├── authRoutes.js           # /api/auth routes
│   │   └── taskRoutes.js           # /api/tasks routes
│   ├── scripts/
│   │   ├── initDb.js               # CLI script for `npm run db:init`
│   │   └── testApi.mjs             # Live API end-to-end verification script
│   ├── tests/
│   │   └── validation.test.js      # Unit & mocked HTTP tests (`node --test`)
│   └── utils/
│       └── validators.js           # Input, date/time, and query validation helpers
└── frontend/
    ├── index.html                  # HTML entry with Google Fonts (Inter)
    ├── package.json                # Frontend dependencies & Vite scripts
    ├── vite.config.js              # Vite config & `/api` proxy to localhost:5000
    └── src/
        ├── App.jsx                 # Route guards & application routes
        ├── index.css               # Global styles & responsive layout rules
        ├── main.jsx                # React root mount
        ├── components/
        │   ├── DeleteConfirmModal.jsx
        │   ├── TaskCard.jsx
        │   ├── TaskModal.jsx
        │   └── Toast.jsx
        ├── context/
        │   └── AuthContext.jsx     # Auth state, token storage & session restore
        ├── layouts/
        │   └── DashboardLayout.jsx # Responsive sidebar & header shell
        ├── pages/
        │   ├── DashboardPage.jsx   # Main task workspace, tabs, stats & toolbar
        │   ├── LoginPage.jsx       # Login form + "Use Demo Account" button
        │   └── RegisterPage.jsx    # Registration form
        ├── services/
        │   └── api.js              # Axios instance with JWT & 401 handling
        └── utils/
            └── dateUtils.js        # Local calendar date & overdue helpers
```

---

## Prerequisites

- **Node.js** (v18 or higher recommended, for `node --watch` and `node --test`) and **npm**
- **MySQL 8+** server running locally or accessible over the network

---

## Environment Setup

Configure `taskflow/backend/.env` (copy from `taskflow/backend/.env.example` if needed):

```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=taskflow_db
JWT_SECRET=taskflow_dev_jwt_secret_change_in_production
CLIENT_URL=http://localhost:5173
```

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `5000` | Port the Express backend listens on |
| `DB_HOST` | `localhost` | MySQL server hostname |
| `DB_PORT` | `3306` | MySQL server port |
| `DB_USER` | `root` | MySQL username |
| `DB_PASSWORD` | _(empty)_ | MySQL password for `DB_USER` |
| `DB_NAME` | `taskflow_db` | Target MySQL database name |
| `JWT_SECRET` | `taskflow_dev_jwt_secret_change_in_production` | Secret key used to sign/verify JWTs (replace in production) |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin for the frontend |

> **Frontend API URL (optional):** `frontend/src/services/api.js` defaults `baseURL` to `/api`, which Vite proxies to `http://localhost:5000` during local development (`frontend/vite.config.js`). Set `VITE_API_URL` if deploying the frontend separately from the backend.

---

## Database Setup

Ensure `DB_PASSWORD` and your MySQL connection values in `taskflow/backend/.env` are set, then choose **any** of the following setup methods:

### 1. Automatic Startup Initialization
Starting the backend (`npm run dev` or `npm start` inside `taskflow/backend`) automatically calls `initDatabase()` in `backend/config/db.js`. It idempotently:
1. Creates `taskflow_db` if it does not exist.
2. Creates the `users` and `tasks` tables.
3. Seeds the demo account (`demo@taskflow.com`) and 7 sample tasks if the demo user does not yet exist.

### 2. Node Initialization Script (`npm run db:init`)
To initialize the schema and seed data explicitly without starting the HTTP server:

```bash
cd taskflow/backend
npm install
npm run db:init
```

### 3. Manual MySQL Import (`schema.sql` & `seed.sql`)
Run the SQL scripts directly against your MySQL 8+ instance from `taskflow/`:

**macOS / Linux / Git Bash:**
```bash
cd taskflow
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

**Windows PowerShell:**
```powershell
cd taskflow
Get-Content database/schema.sql | mysql -u root -p
Get-Content database/seed.sql | mysql -u root -p
```

---

## Running Locally

### 1. Start the Backend

```bash
cd taskflow/backend
npm install
npm run dev      # Development with auto-reload (node --watch server.js)
# or
npm start        # Standard start (node server.js)
```

The API server runs at `http://localhost:5000`.

**Backend Tests:**
```bash
# Unit & mocked HTTP integration tests (no live MySQL required)
npm test

# End-to-end live API check (requires running backend + MySQL)
node scripts/testApi.mjs
```

### 2. Start the Frontend

Open a second terminal:

```bash
cd taskflow/frontend
npm install
npm run dev
```

The Vite dev server runs at `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:5000`.

**Production Frontend Build:**
```bash
npm run build
npm run preview
```

---

## Demo Credentials

A demo user and 7 sample tasks (spanning overdue, today, upcoming, and completed states across all priorities) are seeded automatically:

- **Email:** `demo@taskflow.com`
- **Password:** `Demo@123`

You can also click the **Use Demo Account** button on the `/login` page to auto-fill these credentials.

---

## REST API Endpoints

All `/api/tasks` routes and `/api/auth/me` require an `Authorization: Bearer <token>` header. Task operations are strictly scoped to the authenticated user.

### Health & Authentication

| Method | Endpoint | Auth | Description | Request Body / Params | Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check | — | `200 { status, service, timestamp }` |
| `POST` | `/api/auth/register` | Public | Register a new user | `{ name, email, password, confirmPassword }` | `201 { token, user }` |
| `POST` | `/api/auth/login` | Public | Authenticate user | `{ email, password, rememberMe? }` | `200 { token, user }` |
| `GET` | `/api/auth/me` | Bearer JWT | Fetch current user profile | — | `200 { user }` |

### Tasks

| Method | Endpoint | Auth | Description | Request Body / Query Params | Response |
| --- | --- | --- | --- | --- | --- |
| `GET` | `/api/tasks` | Bearer JWT | List tasks & global user stats | Query: `search`, `status` (`Pending` \| `In Progress` \| `Completed`), `priority` (`Low` \| `Medium` \| `High`), `sort` (`due_date_asc` \| `due_date_desc` \| `created_desc` \| `priority_desc`) | `200 { tasks, stats: { total, pending, inProgress, completed } }` |
| `POST` | `/api/tasks` | Bearer JWT | Create a new task | `{ title, description?, status?, priority?, due_date?, due_time? }` | `201 { task }` |
| `PUT` | `/api/tasks/:id` | Bearer JWT | Update an existing task | `{ title?, description?, status?, priority?, due_date?, due_time? }` | `200 { task }` |
| `PATCH` | `/api/tasks/:id/status` | Bearer JWT | Update only a task's status | `{ status }` (`Pending` \| `In Progress` \| `Completed`) | `200 { task }` |
| `DELETE` | `/api/tasks/:id` | Bearer JWT | Delete a task | — | `200 { message, id }` |
