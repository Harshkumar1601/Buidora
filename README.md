# 🏗️ Buildora

### AI-Powered Construction Project Management Platform

**Build smarter. Manage better.**

Buildora is a full-stack construction management platform designed to help construction companies manage projects, workforce, tasks, attendance, materials, expenses, documents, reports, schedules, notifications, and project analytics from a centralized platform.

It combines a modern **MERN stack architecture**, **role-based access control (RBAC)**, **Docker containerization**, and **Google Gemini AI** to provide an intelligent construction management experience.

---

## 📌 Table of Contents

- [Overview](#-overview)
- [Why Buildora](#-why-buildora)
- [Key Features](#-key-features)
- [User Roles](#-user-roles)
- [Technology Stack](#-technology-stack)
- [System Architecture](#-system-architecture)
- [Project Structure](#-project-structure)
- [Core Modules](#-core-modules)
- [AI Features](#-ai-features)
- [Database](#-database)
- [Authentication and Security](#-authentication-and-security)
- [Dockerization](#-dockerization)
- [Environment Variables](#-environment-variables)
- [Installation](#-installation)
- [Running with Docker](#-running-with-docker)
- [Running Without Docker](#-running-without-docker)
- [Database Seeding](#-database-seeding)
- [API Overview](#-api-overview)
- [Testing & Verification](#-testing--verification)
- [Screenshots](#-screenshots)
- [Future Improvements](#-future-improvements)
- [Contributing](#-contributing)
- [Author](#-author)
- [License](#-license)

---

## 🎯 Overview

Construction projects involve multiple moving parts:

- Projects & Budgets
- Project Managers, Foremen, & Workers
- Task scheduling & Dependencies
- Daily worker attendance & Wages
- Material stock levels & Receipts
- Expenses & Invoices
- Weekly/Daily reports & Site drawings

Managing these activities through separate tools can lead to communication gaps, inaccurate records, delayed updates, and poor visibility into project health.

**Buildora brings these workflows together into one centralized construction management platform.**

The platform allows authorized users to create and manage construction projects, assign workers, track tasks and dependencies, monitor attendance, manage materials and expenses, analyze budgets, upload documents, generate reports, and obtain AI-assisted project insights.

---

## 💡 Why Buildora?

Buildora is designed around the real operational workflow of construction projects.

### Problems Addressed

- Scattered project information across spreadsheets and chat groups
- Difficult workforce coordination and task distribution
- Manual, error-prone attendance tracking
- Poor task visibility and unmonitored dependencies
- Uncontrolled project expenses leading to budget overruns
- Material stock issues causing construction delays
- Lack of centralized documentation (contracts, drawings, blueprints)
- Limited project health visibility

### Solution

Buildora provides a centralized web application where project managers, foremen, and workers can interact in real-time. By managing tasks, attendance, materials, and expenses inside a single database, the system automatically generates real-time dashboards, schedule timelines, financial analyses, and automated alert feeds.

---

## ✨ Key Features

### 🔐 Authentication & Authorization
- User registration and login
- JWT-based authentication
- Password hashing using bcrypt
- Protected routes
- Role-based access control (RBAC)
- User profile management
- Role-specific dashboard views and actions

### 🏗️ Project Management
- Full CRUD operations for construction projects
- Project status tracking (`Planning`, `Active`, `On Hold`, `Completed`, `Delayed`)
- Project progress tracking (weighted tasks calculation)
- Client information (Name, Email, Phone)
- Project budget management (INR `₹` currency)
- Project workforce assignment (Managers, Foremen, Workers)
- Project-level financial information

### 📋 Task Management
- Create, update, and manage project tasks
- Assign tasks to workers
- Task priorities (`Low`, `Medium`, `High`, `Urgent`)
- Task statuses (`To Do`, `In Progress`, `On Hold`, `Completed`)
- Start dates, due dates, and duration tracking
- Overdue task detection
- Task dependencies and prerequisites (blocks progression until prerequisites are completed)
- Real-time notifications upon assignment

### 📊 Project Scheduling
- Visual project schedule
- Gantt-style timeline task visualization
- Task duration tracking and progress bars
- Task dependency links and blocker warnings
- Project timeline bounds and today's vertical marker overlay

### 👷 Workforce Management
- Worker profiles (Name, Email, Skills, Address, Emergency Contact)
- Unified worker directory
- Tracking skills, joining date, and daily wage
- Project workforce assignment
- Worker availability tracking

### 🕒 Attendance Management
- Daily worker attendance rosters
- Attendance statuses (`Present`, `Absent`, `Half Day`, `Leave`, `Holiday`)
- Check-in/check-out timestamp recording
- Project-based attendance logs
- Automated calculated wages (based on status: `Present` = 100%, `Half Day` = 50%)

### 📦 Material & Inventory Management
- Add construction materials
- Track quantities, units, and unit costs
- Supplier information and purchase dates
- Minimum stock levels
- Automatic low-stock warning indicators
- Auto-calculated total cost (`quantity * unitCost`)

### 💰 Expense Management
- Project expense tracking
- Expense categories (`Materials`, `Labor`, `Equipment`, `Subcontractor`, `Permits`, `Utilities`, `Other`)
- Vendor information and payment method (`Cash`, `Bank Transfer`, `Card`, `UPI`)
- Receipt image attachments (Cloudinary storage)
- Expense filtering and search options

### 💵 Budget & Cost Tracking
- Project budget
- Actual project expenses (sum of all project expenses)
- Remaining budget
- Budget utilization percentage with status alerts
- Category-based cost breakdown
- Over-budget warnings and alerts

### 📝 Daily Reports
- Create and compile daily project reports
- Record site progress and notes
- Track project activities, attendance, expenses, and materials logged on a specific day
- Single date calendar selector

### 📁 Document Management
- Upload project documents
- Store project-related files (contracts, drawings, blueprints, invoices)
- Manage file metadata
- Supports PDF, PNG, JPG, JPEG, WEBP, and CSV formats via Cloudinary

### 🔔 Notifications
- Bell icon and unread count badge in Navbar
- Notifications dropdown panel
- Action navigation links (clicking a notification opens the relevant project/task)
- Project-level Activity Feed logging all operational events (task created, expense added, etc.)

### 📈 Analytics Dashboard
- Project statistics (active, completed, budget, actual spend, remaining budget, average progress)
- Visual charts using Recharts:
  - Cost Over Time Area Chart
  - Expenses by Category Distribution Pie Chart
  - Task Status Distribution Pie Chart
  - Material Cost by Category Bar Chart
- Project summary portfolio table with CSV export

### 🤖 AI Assistant
Buildora integrates Google Gemini to provide AI-assisted construction project analysis.
The AI assistant can:
- Perform project health analysis and risk analysis
- Identify project bottlenecks and delays
- Recommend recovery plans and schedule adjustments
- Answer construction-related queries
- Provide context-aware project insights based on live database data

AI requests are routed securely through the Express backend, keeping the Gemini API key hidden from the frontend.

---

## 👥 User Roles

Buildora supports role-based access control (RBAC).

| Role | Permissions |
|------|-------------|
| **Admin** | Full system access. Create/edit/delete users, projects, workforce, financial metrics, and documents. |
| **Project Manager** | Manage assigned projects, assign workforce, create tasks, approve expenses, log inventory, upload documents, and generate reports. |
| **Foreman** | Manage site operations. Record daily attendance, check-in/out workers, view tasks, add expenses, log material logs, and view documents. |
| **Worker** | View assigned tasks, track progress, log task completion, and view personal attendance history. |

Permissions are enforced through protected backend routes and frontend access control.

---

## 🛠️ Technology Stack

### Frontend
- **React 18** + **Vite**
- **Tailwind CSS v4** – utility-first styling
- **React Router v6** – client-side routing
- **Axios** – HTTP client with interceptors
- **Recharts** – data visualization
- **Lucide React** – icons

### Backend
- **Node.js** + **Express.js**
- **Mongoose** – MongoDB ODM
- **JWT** – authentication
- **bcryptjs** – password hashing
- **Helmet** – security headers
- **express-rate-limit** – rate limiting
- **Multer** + **Cloudinary** – file uploads
- **@google/generative-ai** – Gemini AI SDK

### Database
- **MongoDB** (local Docker or MongoDB Atlas)

### DevOps
- **Docker** + **Docker Compose**
- **Nginx** (production frontend serving)

---

## 🏛️ System Architecture

```text
                    ┌─────────────────────────┐
                    │        Buildora         │
                    │     React Frontend      │
                    └────────────┬────────────┘
                                 │
                                 │ HTTP / REST API
                                 ▼
                    ┌─────────────────────────┐
                    │      Express Server     │
                    │       Node.js API       │
                    └────────────┬────────────┘
                                 │
              ┌──────────────────┼──────────────────┐
              │                  │                  │
              ▼                  ▼                  ▼
       ┌─────────────┐    ┌─────────────┐   ┌──────────────┐
       │   MongoDB   │    │  Cloudinary │   │ Google Gemini│
       │  Database   │    │File Storage │   │   AI Engine  │
       └─────────────┘    └─────────────┘   └──────────────┘
```

### Application Flow

```text
User
  │
  ▼
React Frontend
  │
  ▼
Axios / REST API
  │
  ▼
Express Backend
  │
  ├── Authentication & Authorization (JWT)
  ├── Business Logic & Controllers
  ├── Input Validation & Security (Rate limits, Helmet)
  ├── File Upload Handling (Multer)
  └── AI Integration (Gemini SDK)
  │
  ├──────────────► MongoDB (Mongoose models)
  │
  ├──────────────► Cloudinary (File storage)
  │
  └──────────────► Google Gemini (AI generation)
```

---

## 📁 Project Structure

```text
Buidora/
│
├── client/                    # React frontend application
│   ├── src/
│   │   ├── components/        # Reusable UI components (auth, layout, ui)
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── hooks/             # Custom React hooks
│   │   ├── layouts/           # DashboardLayout
│   │   ├── pages/             # Page components (auth, projects, tasks, etc.)
│   │   ├── services/          # Axios API communication modules
│   │   ├── App.jsx            # React app routing
│   │   ├── index.css          # Tailwind CSS global styles
│   │   └── main.jsx           # App entry point
│   ├── Dockerfile             # Multi-stage production build Dockerfile
│   ├── nginx.conf             # Nginx configuration for client serving
│   └── package.json
│
├── server/                    # Node.js Express backend API
│   ├── src/
│   │   ├── config/            # DB configuration, Cloudinary setup
│   │   ├── controllers/       # Route logic controllers
│   │   ├── middleware/        # Authentication, error handling, file uploads
│   │   ├── models/            # Mongoose schemas & indexes
│   │   ├── routes/            # Express router mapping
│   │   ├── utils/             # Helper utilities & seed scripts
│   │   └── server.js          # Express app entry point
│   ├── Dockerfile             # Alpine-based backend API Dockerfile
│   └── package.json
│
├── docker-compose.yml         # Container orchestrator
├── .env.example               # Configuration template
├── .gitignore                 # Excluded directories (node_modules, .env, build)
└── README.md
```

---

## 🧩 Core Modules

| Module         | Purpose                                 |
| -------------- | --------------------------------------- |
| **Authentication** | Login, registration and RBAC enforcement |
| **Projects**       | Construction project management and budgets |
| **Workforce**      | Worker profiles, skills, and project assignments |
| **Tasks**          | Task creation, assignment, priorities, and status |
| **Dependencies**   | Task dependency blocker management |
| **Scheduling**     | Gantt-style project scheduling timeline |
| **Attendance**     | Daily worker attendance, check-in/out, and wage auto-calculation |
| **Inventory**      | Construction material tracking and low-stock alerts |
| **Expenses**       | Project expense management and receipt uploads |
| **Budget**         | Budget utilization metrics and over-budget warnings |
| **Reports**        | Daily construction site logs and reports |
| **Documents**      | Project document management and Cloudinary file uploads |
| **Notifications**  | System, task, and project alerts |
| **Analytics**      | Project and financial analytics dashboards with CSV export |
| **AI Assistant**   | Google Gemini AI-powered project insights |

---

## 🤖 AI Features

Buildora uses **Google Gemini** for AI-assisted project intelligence.

### AI Capabilities
- **Project Health Analysis**: Assess task delays, cost overruns, and attendance rates to assign a health score.
- **Delay Identification**: Pinpoint blocked tasks and calculate impact on project completion.
- **Risk Analysis**: Detect low material stocks, unassigned critical tasks, and budget warnings.
- **Project Recommendations**: Generate recovery plans and schedule adjustments based on current metrics.

---

## 🗄️ Database

Buildora uses MongoDB with Mongoose ODM.

Major data entities (Mongoose models in `server/src/models/`):
- **User**: System user accounts (Admin, PM, Foreman) and worker extension profiles.
- **Project**: Projects detail metadata, budget, members, and assigned workers.
- **Task**: Project tasks, deadlines, progress, priorities, status, and task dependencies.
- **Attendance**: Daily worker attendance logs, check-in/out timestamps, and wage calculations.
- **Material**: Material inventory tracking, unit costs, minimum stock, and total cost calculations.
- **Expense**: Project expenses, category, vendor, amount, and receipt details.
- **DailyReport**: Site progress logs, attendance stats, expense summary, and notes.
- **Document**: Document metadata, file format, URL, category, and related project.
- **Notification**: Notification alerts, recipient, type, read status, and link references.
- **AIConversation**: Chat history between users and the AI Assistant.
- **Activity**: Activity logs tracking user actions within projects.

---

## 🔐 Authentication and Security

Buildora implements several security mechanisms:
- **JWT authentication**: Stateless token auth stored and parsed securely.
- **Bcrypt password hashing**: Salt rounds of 12 for strong hash storage.
- **Protected API routes**: Middleware authentication (`protect`) and authorization checks (`authorize`).
- **Helmet security headers**: Set HTTP headers for protection against XSS, clickjacking, etc.
- **Express rate limiting**: Global rate limiter (500 requests per 15 min) and stricter auth rate limiter (20 requests per 15 min on `/api/auth/`).
- **Input validation**: Enforced constraints on budgets, wages, and quantities to prevent negative inputs.
- **CORS configuration**: Explicit allowed origins constraint (`http://localhost:3000`, `http://localhost:5173`).
- **Non-root Docker backend user**: Node container runs under unprivileged `buildora` user for process isolation.
- **`.env` exclusion**: Excludes credentials from git history using `.gitignore` and `.dockerignore`.

---

## 🐳 Dockerization

Buildora is fully containerized using Docker Compose.

### Docker Services
- **mongo**: Official MongoDB 7.0 database image with persistent volume data storage.
- **backend**: Customized Node 20 backend API image.
- **frontend**: Multi-stage build client image served using Nginx for production-like SPA routing.

---

## 🔧 Environment Variables

Create environment files from the provided examples.

### Backend Setup
Create `server/.env`:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/buildora # Use mongodb://mongo:27017/buildora inside Docker
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000

# Third-party integrations
GEMINI_API_KEY=your_google_gemini_api_key
CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

# Optional Rate Limits Override
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=500
AUTH_RATE_LIMIT_MAX=20
```

### Frontend Setup
Create `client/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```

---

## 🚀 Installation

### Prerequisites
Install the following on your system:
- **Node.js 18+** & **npm**
- **Git**
- **Docker Desktop**

---

## 🐳 Running with Docker

This is the recommended method.

### 1. Clone the repository
```bash
git clone https://github.com/Harshkumar1601/Buidora.git
cd Buidora
```

### 2. Configure environment variables
Create the required `.env` files inside `server/` and `client/` directories based on the `.env.example` templates.

### 3. Build and Start the application
```bash
docker compose up --build -d
```

### 4. Check running containers
```bash
docker compose ps
```

### 5. View logs
```bash
docker compose logs -f backend
```

### 6. Stop the application
```bash
docker compose down
```

### Application URLs
- **Frontend URL**: `http://localhost:3000`
- **Backend API**: `http://localhost:5000`
- **API Health Endpoint**: `http://localhost:5000/api/health`

---

## 💻 Running Without Docker

### 1. Run MongoDB locally
Ensure MongoDB is running on your local machine (`mongodb://localhost:27017`).

### 2. Start Backend API
```bash
cd server
npm install
npm run dev
```
Backend runs on `http://localhost:5000`.

### 3. Start Frontend Client
Open another terminal:
```bash
cd client
npm install
npm run dev
```
Frontend runs on `http://localhost:5173`.

---

## 🌱 Database Seeding

To populate the database with complete construction demo records (admin accounts, project managers, foremen, workers, projects, task schedules, and materials):

```bash
cd server
npm run seed
```

**Seeded Logins**:
- **Admin**: `admin@buildora.dev` (Password: `BuildoraAdmin123!`)
- **Project Manager**: `alice.pm@buildora.dev` or `bob.pm@buildora.dev` (Password: `password123`)
- **Foreman**: `charlie.f@buildora.dev` (Password: `password123`)

---

## 🔗 API Overview

Buildora exposes REST API routes:

### Authentication
- `POST /api/auth/register` — Create user
- `POST /api/auth/login` — Authenticate user & get JWT token
- `POST /api/auth/logout` — Logout user
- `GET  /api/auth/me` — Retrieve active user details
- `PUT  /api/auth/profile` — Update name, email, phone
- `PUT  /api/auth/password` — Change password

### Projects
- `GET    /api/projects` — List accessible projects
- `GET    /api/projects/stats` — Portfolio statistics summary
- `POST   /api/projects` — Create project
- `GET    /api/projects/:id` — Get project details
- `PUT    /api/projects/:id` — Update project metadata
- `DELETE /api/projects/:id` — Hard delete project (Admin only)
- `GET    /api/projects/:id/workforce` — Get workforce list
- `POST   /api/projects/:id/workforce` — Add worker to project
- `DELETE /api/projects/:id/workforce/:workerId` — Remove worker from project
- `GET    /api/projects/:id/attendance` — Get project attendance stats

### Tasks
- `GET    /api/projects/:projectId/tasks` — List tasks for project
- `POST   /api/projects/:projectId/tasks` — Create task for project
- `GET    /api/tasks/:id` — Get single task details
- `PUT    /api/tasks/:id` — Update task status, progress, assignee, dependencies
- `DELETE /api/tasks/:id` — Delete task
- `GET    /api/tasks/project/:projectId/schedule` — Get Gantt scheduling timeline stats

### Workforce
- `GET    /api/workforce` — List all registered workers
- `POST   /api/workforce` — Create new worker (User with Worker role)
- `GET    /api/workforce/:id` — Get worker details
- `PUT    /api/workforce/:id` — Update worker information
- `PATCH  /api/workforce/:id/status` — Toggle worker active status

### Attendance
- `GET    /api/attendance/summary` — Daily attendance summary metrics
- `GET    /api/attendance` — List daily attendance logs
- `GET    /api/attendance/worker/:workerId` — Get attendance logs for worker
- `POST   /api/attendance` — Mark worker attendance
- `POST   /api/attendance/bulk` — Bulk save attendance for project workforce
- `PUT    /api/attendance/:id` — Update attendance record
- `PATCH  /api/attendance/:id/check-in` — Check-in worker
- `PATCH  /api/attendance/:id/check-out` — Check-out worker

### Materials
- `GET    /api/materials` — List inventory items
- `POST   /api/materials` — Create material record
- `GET    /api/materials/:id` — Get material details
- `PUT    /api/materials/:id` — Update material stock/cost details
- `DELETE /api/materials/:id` — Delete material log

### Expenses
- `GET    /api/expenses` — List expenses
- `POST   /api/expenses` — Log expense (with receipt upload)
- `GET    /api/expenses/summary/:projectId` — Get project financial summary
- `GET    /api/expenses/:id` — Get expense details
- `PUT    /api/expenses/:id` — Update expense details & receipt
- `DELETE /api/expenses/:id` — Delete expense

### Reports
- `GET    /api/reports/overview` — Compiles portfolio analytics overview
- `GET    /api/reports/project/:projectId` — Detailed analytics overview for project
- `GET    /api/reports/daily` — Compiles daily operational site report

### Documents
- `POST   /api/documents/upload` — Upload contract/drawing/permit document
- `GET    /api/documents` — List documents
- `GET    /api/documents/:id` — Get document details
- `PUT    /api/documents/:id` — Update document metadata
- `DELETE /api/documents/:id` — Delete document file from Cloudinary and DB

### Notifications
- `GET    /api/notifications` — List notification alerts
- `GET    /api/notifications/unread-count` — Count unread alerts
- `PATCH  /api/notifications/read-all` — Mark all alerts as read
- `PATCH  /api/notifications/:id/read` — Mark notification read
- `DELETE /api/notifications/:id` — Delete alert
- `GET    /api/notifications/activity/:projectId` — Activity Feed for project

---

## 🧪 Testing & Verification

### Health Endpoint Check
Query the health check endpoint:
```text
http://localhost:5000/api/health
```
Response payload:
```json
{
  "success": true,
  "message": "Buildora API is running",
  "version": "1.0.0",
  "timestamp": "2026-08-15T18:36:28.358Z",
  "environment": "development"
}
```

### Docker compose checklist
Verify the containers status:
```bash
docker compose ps
```
Required output:
```text
buildora-mongo      mongo:7.0               Up (healthy)
buildora-backend    buildora-backend        Up (healthy)
buildora-frontend   buildora-frontend       Up
```

---

## 📸 Screenshots

*Screenshots will be uploaded here as final UI mockups are finalized.*

---

## 🔮 Future Improvements

Potential enhancements:
- Real-time chat messaging and comments inside tasks.
- Advanced automated predictive project risk scoring.
- Field workers mobile app (offline sync capability).
- Push alerts using service worker Web Push.
- Advanced document version tracking.

---

## 🤝 Contributing

Contributions are welcome.
1. Fork the repository
2. Create your branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## 👨💻 Author

### Harsh Kumar
- **GitHub**: [https://github.com/Harshkumar1601](https://github.com/Harshkumar1601)
- **Project**: [https://github.com/Harshkumar1601/Buidora](https://github.com/Harshkumar1601/Buidora)

---

## 📄 License

> License information has not yet been specified.

---

## ⭐ Project

If you find Buildora interesting, consider giving the repository a star ⭐