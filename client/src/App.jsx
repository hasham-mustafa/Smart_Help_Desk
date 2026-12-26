import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext.jsx'
import AppLayout from './layouts/AppLayout.jsx'
import LoginPage from './pages/auth/LoginPage.jsx'
import ProtectedRoute from './routes/ProtectedRoute.jsx'
import './App.css'

const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage.jsx'))
const TicketsPage = lazy(() => import('./pages/tickets/TicketsPage.jsx'))
const NewTicketPage = lazy(() => import('./pages/tickets/NewTicketPage.jsx'))
const TicketDetailsPage = lazy(() => import('./pages/tickets/TicketDetailsPage.jsx'))
const AssetsPage = lazy(() => import('./pages/assets/AssetsPage.jsx'))
const AssetFormPage = lazy(() => import('./pages/assets/AssetFormPage.jsx'))
const AssetDetailsPage = lazy(() => import('./pages/assets/AssetDetailsPage.jsx'))
const AssetCategoriesPage = lazy(() => import('./pages/assets/AssetCategoriesPage.jsx'))
const SoftwareLicensesPage = lazy(() => import('./pages/assets/SoftwareLicensesPage.jsx'))
const ServiceRequestsPage = lazy(() => import('./pages/requests/ServiceRequestsPage.jsx'))
const ApprovalsPage = lazy(() => import('./pages/requests/ApprovalsPage.jsx'))
const KnowledgePage = lazy(() => import('./pages/knowledge/KnowledgePage.jsx'))
const KnowledgeCategoriesPage = lazy(() => import('./pages/knowledge/KnowledgeCategoriesPage.jsx'))
const ChatbotPage = lazy(() => import('./pages/knowledge/ChatbotPage.jsx'))
const SlaPoliciesPage = lazy(() => import('./pages/admin/SlaPoliciesPage.jsx'))
const AuditLogsPage = lazy(() => import('./pages/admin/AuditLogsPage.jsx'))
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage.jsx'))
const SignupPage = lazy(() => import('./pages/auth/SignupPage.jsx'))
const PendingRegistrationsPage = lazy(() => import('./pages/admin/PendingRegistrationsPage.jsx'))
const StaffManagementPage = lazy(() => import('./pages/admin/StaffManagementPage.jsx'))

function AppRoutes() {
  return (
    <Suspense fallback={<p className="loading-state">Loading workspace…</p>}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route
          element={(
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          )}
        >
          <Route index element={<DashboardPage />} />
          <Route
            path="pending-registrations"
            element={(
              <ProtectedRoute allowedRoles={['Admin']}>
                <PendingRegistrationsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="staff-management"
            element={(
              <ProtectedRoute allowedRoles={['Admin']}>
                <StaffManagementPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="tickets"
            element={(
              <ProtectedRoute allowedRoles={['Employee', 'Technician', 'Team Lead', 'Admin']}>
                <TicketsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="tickets/new"
            element={(
              <ProtectedRoute allowedRoles={['Employee']}>
                <NewTicketPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="tickets/:id"
            element={(
              <ProtectedRoute allowedRoles={['Employee', 'Technician', 'Team Lead', 'Admin']}>
                <TicketDetailsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="assets"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <AssetsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="assets/new"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <AssetFormPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="assets/:id/edit"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <AssetFormPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="assets/:id"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <AssetDetailsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="asset-categories"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <AssetCategoriesPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="licenses"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <SoftwareLicensesPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="requests"
            element={(
              <ProtectedRoute allowedRoles={['Employee', 'Asset Manager', 'Admin']}>
                <ServiceRequestsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="approvals"
            element={(
              <ProtectedRoute allowedRoles={['Asset Manager', 'Admin']}>
                <ApprovalsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="knowledge"
            element={(
              <ProtectedRoute allowedRoles={['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin']}>
                <KnowledgePage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="knowledge/:id"
            element={(
              <ProtectedRoute allowedRoles={['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin']}>
                <KnowledgePage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="knowledge-categories"
            element={(
              <ProtectedRoute allowedRoles={['Admin']}>
                <KnowledgeCategoriesPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="chatbot"
            element={(
              <ProtectedRoute allowedRoles={['Employee', 'Technician', 'Team Lead', 'Asset Manager', 'Admin']}>
                <ChatbotPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="sla-policies"
            element={(
              <ProtectedRoute allowedRoles={['Admin']}>
                <SlaPoliciesPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="audit-logs"
            element={(
              <ProtectedRoute allowedRoles={['Admin']}>
                <AuditLogsPage />
              </ProtectedRoute>
            )}
          />
          <Route
            path="reports"
            element={(
              <ProtectedRoute allowedRoles={['Technician', 'Team Lead', 'Admin']}>
                <ReportsPage />
              </ProtectedRoute>
            )}
          />
        </Route>
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes>
    </Suspense>
  )
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
