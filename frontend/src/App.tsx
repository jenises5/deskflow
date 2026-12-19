import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute, PublicRoute } from './components/Auth/ProtectedRoute';
import { MainLayout } from './components/Layout/MainLayout';

import { Login } from './pages/Auth/Login';
import { EmployeeRegistration } from './pages/EmployeeRegistration';
import { Dashboard } from './pages/Admin/Dashboard';
import { AllTickets } from './pages/Admin/AllTickets';
import { UserManagement } from './pages/Admin/UserManagement';
import { CategoryManagement } from './pages/Admin/CategoryManagement';
import { MyTickets } from './pages/Employee/MyTickets';
import { CreateTicket } from './pages/Employee/CreateTicket';
import { ITSupportTickets } from './pages/ITSupport/Tickets';
import { ITSupportTicketDetails } from './pages/ITSupport/TicketDetails';
import { ProfileSettings } from './pages/ProfileSettings';

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={
              <PublicRoute><Login /></PublicRoute>
            } />

            <Route path="/register" element={
              <PublicRoute><EmployeeRegistration /></PublicRoute>
            } />

            {/* Authenticated routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<MainLayout />}>
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="profile" element={<ProfileSettings />} />
                <Route path="tickets/:ticketId" element={<ITSupportTicketDetails />} />

                {/* Employee routes */}
                <Route element={<ProtectedRoute allowedRoles={['employee']} />}>
                  <Route path="my-tickets" element={<MyTickets />} />
                  <Route path="tickets/create" element={<CreateTicket />} />
                </Route>

                {/* IT Support routes */}
                <Route element={<ProtectedRoute allowedRoles={['it_support']} />}>
                  <Route path="it-support-tickets" element={<ITSupportTickets />} />
                </Route>

                {/* Administrator routes */}
                <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
                  <Route path="all-tickets" element={<AllTickets />} />
                  <Route path="tickets/all" element={<Navigate to="/all-tickets" replace />} />
                  <Route path="users" element={<UserManagement />} />
                  <Route path="categories" element={<CategoryManagement />} />
                </Route>
              </Route>
            </Route>

            <Route path="*" element={<div>Page not found.</div>} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
