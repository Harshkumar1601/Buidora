import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'

// Layouts
import DashboardLayout from './layouts/DashboardLayout'

// Public Pages
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'

// Protected Pages (stubs ready for Phase 2+)
import DashboardPage from './pages/DashboardPage'
import ProjectsPage from './pages/projects/ProjectsPage'
import ProjectCreatePage from './pages/projects/ProjectCreatePage'
import ProjectDetailsPage from './pages/projects/ProjectDetailsPage'
import ProjectEditPage from './pages/projects/ProjectEditPage'
import ProjectSchedulePage from './pages/projects/ProjectSchedulePage'
import ProjectTasksPage from './pages/tasks/ProjectTasksPage'
import TaskCreatePage from './pages/tasks/TaskCreatePage'
import TaskDetailsPage from './pages/tasks/TaskDetailsPage'
import TasksPage from './pages/tasks/TasksPage'
import WorkersPage from './pages/workers/WorkersPage'
import WorkerDetailsPage from './pages/workers/WorkerDetailsPage'
import AttendancePage from './pages/attendance/AttendancePage'
import InventoryPage from './pages/inventory/InventoryPage'
import ExpensesPage from './pages/expenses/ExpensesPage'
import ReportsPage from './pages/reports/ReportsPage'
import DocumentsPage from './pages/documents/DocumentsPage'
import AIAssistantPage from './pages/ai/AIAssistantPage'
import AnalyticsPage from './pages/analytics/AnalyticsPage'
import NotificationsPage from './pages/notifications/NotificationsPage'
import ProfilePage from './pages/profile/ProfilePage'
import SettingsPage from './pages/settings/SettingsPage'
import UsersAdminPage from './pages/admin/UsersAdminPage'
import NotFoundPage from './pages/NotFoundPage'

// Guards
import ProtectedRoute from './components/auth/ProtectedRoute'

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            {/* Protected Routes inside Dashboard Layout */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="projects">
                <Route index element={<ProjectsPage />} />
                <Route path="new" element={<ProtectedRoute roles={['Admin', 'Project Manager']}><ProjectCreatePage /></ProtectedRoute>} />
                <Route path=":id" element={<ProjectDetailsPage />} />
                <Route path=":id/edit" element={<ProtectedRoute roles={['Admin', 'Project Manager', 'Foreman']}><ProjectEditPage /></ProtectedRoute>} />
                <Route path=":projectId/tasks" element={<ProjectTasksPage />} />
                <Route path=":projectId/tasks/new" element={<ProtectedRoute roles={['Admin', 'Project Manager', 'Foreman']}><TaskCreatePage /></ProtectedRoute>} />
                <Route path=":projectId/tasks/:taskId" element={<TaskDetailsPage />} />
                <Route path=":projectId/schedule" element={<ProjectSchedulePage />} />
              </Route>
              <Route path="tasks" element={<TasksPage />} />
              <Route path="workers">
                <Route index element={<WorkersPage />} />
                <Route path=":id" element={<WorkerDetailsPage />} />
              </Route>
              <Route path="attendance" element={<AttendancePage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="expenses" element={<ExpensesPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route path="documents" element={<DocumentsPage />} />
              <Route path="ai-assistant" element={<AIAssistantPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route
                path="admin/users"
                element={
                  <ProtectedRoute roles={['Admin']}>
                    <UsersAdminPage />
                  </ProtectedRoute>
                }
              />
            </Route>

            {/* 404 */}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
