# Buildora - AI-Powered Construction Management Platform

> **Build Smarter. Manage Better.**

Buildora is a production-quality, full-stack MERN web application designed for construction companies. It provides a comprehensive platform for project managers, foremen, and workers to manage construction projects, track workforce, monitor materials, and get AI-powered insights through Google Gemini.

---

## 🏗️ Overview

Buildora solves real construction management challenges:

- **Project Tracking** – Monitor active, delayed, and completed construction projects
- **Task Management** – Assign and track tasks with priority levels and deadlines
- **Workforce Management** – Manage workers, attendance, and daily wages
- **Material Inventory** – Track stock levels with automated low-stock alerts
- **Expense Management** – Monitor project expenses and budget utilization
- **Daily Reports** – Structured daily site reports with photo uploads
- **Document Storage** – Upload and manage contracts, drawings, and invoices
- **AI Assistant** – Ask Buildora AI about project health, delays, risks, and recommendations
- **Analytics** – Visual dashboards with Recharts for data-driven decisions
- **Role-Based Access** – Admin, Project Manager, Foreman, and Worker roles

---

## ✨ Features

| Feature | Description |
|---|---|
| 🔐 Authentication | JWT-based auth with bcrypt password hashing |
| 👥 Role-Based Access | 4 roles with fine-grained permissions |
| 🏗️ Project Management | Full CRUD with progress tracking and health scores |
| ✅ Task Management | Priority levels, status tracking, overdue detection |
| 👷 Workforce | Worker profiles, skills, wages, project assignments |
| 📋 Attendance | Daily attendance recording with check-in/out |
| 📦 Inventory | Material tracking with low-stock notifications |
| 💰 Expenses | Category-based expense tracking and budget alerts |
| 📝 Daily Reports | Structured reports with Cloudinary photo uploads |
| 📁 Documents | File management via Cloudinary |
| 🤖 AI Assistant | Google Gemini with database context |
| 📊 Analytics | Interactive charts with Recharts |
| 🔔 Notifications | Real-time system notifications |
| 🐳 Docker | Full containerized local development |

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

## 🏛️ Architecture

```
buildora/
├── client/                    # React/Vite frontend
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   │   ├── auth/          # Protected route
│   │   │   ├── layout/        # Sidebar, Navbar
│   │   │   └── ui/            # StatusBadge, ProgressBar, etc.
│   │   ├── context/           # AuthContext, ToastContext
│   │   ├── hooks/             # Custom React hooks
│   │   ├── layouts/           # DashboardLayout
│   │   ├── pages/             # One folder per feature
│   │   ├── services/          # Axios service modules
│   │   └── utils/             # Helper utilities
│   ├── Dockerfile
│   ├── nginx.conf
│   └── vite.config.js
│
├── server/                    # Express.js backend
│   └── src/
│       ├── config/            # database.js, cloudinary.js
│       ├── controllers/       # Route handlers
│       ├── middleware/        # auth, error handling
│       ├── models/            # Mongoose schemas
│       │   ├── User.js
│       │   ├── Project.js
│       │   ├── Task.js
│       │   ├── Worker.js
│       │   ├── Attendance.js
│       │   ├── Material.js
│       │   ├── Expense.js
│       │   ├── DailyReport.js
│       │   ├── Document.js
│       │   ├── Notification.js
│       │   └── AIConversation.js
│       ├── routes/            # Express routers
│       ├── services/          # Business logic
│       ├── utils/             # apiResponse, generateToken
│       └── server.js          # Entry point
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## 🔑 Environment Variables

### Backend (`server/.env`)

| Variable | Description | Required |
|---|---|---|
| `PORT` | Server port (default: 5000) | No |
| `NODE_ENV` | Environment (development/production) | Yes |
| `MONGODB_URI` | MongoDB connection string | Yes |
| `JWT_SECRET` | JWT signing secret (use strong random value) | Yes |
| `JWT_EXPIRES_IN` | Token expiry (e.g., `7d`) | No |
| `GEMINI_API_KEY` | Google Gemini API key | Phase 7 |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name | Phase 5 |
| `CLOUDINARY_API_KEY` | Cloudinary API key | Phase 5 |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret | Phase 5 |
| `CLIENT_URL` | Frontend URL for CORS | Yes |

### Frontend (`client/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API base URL |

---

## 🚀 Running Locally

### Prerequisites

- Node.js 18+
- MongoDB (local or Docker)
- npm

### Method 1: Manual (Development)

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/buildora.git
cd buildora

# 2. Backend setup
cd server
cp .env.example .env       # Edit with your values
npm install
npm run dev                # Runs on http://localhost:5000

# 3. Frontend setup (new terminal)
cd client
cp .env.example .env       # Edit if needed
npm install
npm run dev                # Runs on http://localhost:5173
```

### Method 2: Docker Compose (Recommended)

```bash
# Start all services (MongoDB + Backend + Frontend)
docker-compose up --build

# Access:
# Frontend: http://localhost:3000
# Backend API: http://localhost:5000
# MongoDB: mongodb://localhost:27017

# Run in background
docker-compose up -d

# View logs
docker-compose logs -f backend

# Stop everything
docker-compose down

# Stop and remove volumes (fresh start)
docker-compose down -v
```

---

## 🗄️ MongoDB Setup

### Local Docker (Included in docker-compose.yml)
MongoDB is automatically started when you run `docker-compose up`.

### MongoDB Atlas (Production)
1. Create a free cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas)
2. Create a database user
3. Whitelist your IP address
4. Get the connection string
5. Set `MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/buildora`

### Seed Database (Demo Data)
```bash
cd server
npm run seed
```

This creates:
- 1 Admin user
- 1 Project Manager
- 1 Foreman
- 3 Workers
- 3-5 Construction projects
- Tasks, Materials, Expenses, Attendance, Daily Reports

---

## 🤖 Google Gemini AI Setup

1. Go to [Google AI Studio](https://aistudio.google.com/app/apikey)
2. Create a new API key
3. Add to `server/.env`:
   ```
   GEMINI_API_KEY=your_key_here
   ```

> ⚠️ **IMPORTANT**: Never expose this key in frontend code. Buildora routes all AI requests through the backend.

---

## ☁️ Cloudinary Setup

1. Create a free account at [cloudinary.com](https://cloudinary.com)
2. Get credentials from your Cloudinary Console
3. Add to `server/.env`:
   ```
   CLOUDINARY_CLOUD_NAME=your_cloud_name
   CLOUDINARY_API_KEY=your_api_key
   CLOUDINARY_API_SECRET=your_api_secret
   ```

---

## 🔗 API Overview

All APIs use consistent JSON response format:

**Success:**
```json
{ "success": true, "message": "...", "data": {} }
```

**Error:**
```json
{ "success": false, "message": "...", "errors": [] }
```

### Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| GET | `/api/projects` | List projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id/health` | Project health score |
| GET | `/api/tasks` | List tasks |
| GET | `/api/workers` | List workers |
| GET | `/api/attendance` | Attendance records |
| GET | `/api/materials` | Inventory |
| GET | `/api/expenses` | Expenses |
| GET | `/api/reports` | Daily reports |
| POST | `/api/documents/upload` | Upload document |
| GET | `/api/notifications` | Notifications |
| POST | `/api/ai/chat` | AI conversation |
| POST | `/api/ai/analyze/:id` | AI project analysis |
| GET | `/api/analytics/dashboard` | Dashboard stats |
| GET | `/api/health` | System health check |

---

## 🧪 Verification

### Backend Health Check
```
GET http://localhost:5000/api/health
```
Expected: `{ "success": true, "message": "Buildora API is running" }`

### Frontend
Open `http://localhost:5173` — should show the Buildora login page.

---

## 🔐 Demo Credentials

After running the seed script:

| Role | Email | Password |
|---|---|---|
| Admin | admin@buildora.dev | BuildoraAdmin123 |
| Project Manager | manager@buildora.dev | BuildoraPM123 |
| Foreman | foreman@buildora.dev | BuildoraForeman123 |
| Worker | worker@buildora.dev | BuildoraWorker123 |

> ⚠️ For development only. Never use these in production.

---

## 🚢 Deployment

### Frontend → Vercel

```bash
cd client
npm run build
# Connect your GitHub repo to Vercel
# Set: VITE_API_URL=https://your-backend.onrender.com
```

### Backend → Render

1. Create a new Web Service on Render
2. Connect your GitHub repo
3. Root directory: `server`
4. Build command: `npm install`
5. Start command: `node src/server.js`
6. Add all environment variables from `server/.env.example`

### Database → MongoDB Atlas

Set `MONGODB_URI` to your Atlas connection string on Render.

---

## 📋 Implementation Phases

| Phase | Module | Status |
|---|---|---|
| 1 | Architecture & Foundation | ✅ Complete |
| 2 | Authentication & Users | ⏳ Next |
| 3 | Projects & Tasks | ⏳ Upcoming |
| 4 | Workforce & Attendance & Inventory | ⏳ Upcoming |
| 5 | Expenses, Reports & Documents | ⏳ Upcoming |
| 6 | Analytics & Notifications | ⏳ Upcoming |
| 7 | Buildora AI (Gemini) | ⏳ Upcoming |
| 8 | Polish, Testing & Deployment | ⏳ Upcoming |

---

## 🔮 Future Improvements

- Real-time notifications with Socket.IO
- Mobile app with React Native
- Gantt chart timeline view
- PDF report generation
- Email notifications
- Two-factor authentication
- Multi-language support
- Offline mode with PWA support

---

## 📄 License

MIT License - see LICENSE for details.

---

<p align="center">
  Built with ❤️ using the MERN Stack + Google Gemini AI
  <br/>
  <strong>Buildora</strong> — Build Smarter. Manage Better.
</p>
#   B u i d o r a  
 