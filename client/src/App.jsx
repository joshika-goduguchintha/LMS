import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';

// Auth pages
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import ResetPassword from './pages/auth/ResetPassword';
import ChangePassword from './pages/auth/ChangePassword';

// Layout
import DashboardLayout from './components/DashboardLayout';

// Admin pages
import AdminDashboard from './pages/admin/AdminDashboard';
import ManageBooks from './pages/admin/ManageBooks';
import ManageUsers from './pages/admin/ManageUsers';
import ManageLoans from './pages/admin/ManageLoans';
import ManageFines from './pages/admin/ManageFines';
import ManageReservations from './pages/admin/ManageReservations';
import ManageCategories from './pages/admin/ManageCategories';
import ManageAuthors from './pages/admin/ManageAuthors';
import SystemSettings from './pages/admin/SystemSettings';
import AuditLogs from './pages/admin/AuditLogs';
import Reports from './pages/admin/Reports';

// Student pages
import StudentDashboard from './pages/student/StudentDashboard';
import BrowseBooks from './pages/student/BrowseBooks';
import MyLoans from './pages/student/MyLoans';
import MyFines from './pages/student/MyFines';
import MyReservations from './pages/student/MyReservations';
import ReadingList from './pages/student/ReadingList';
import Profile from './pages/shared/Profile';
import Notifications from './pages/shared/Notifications';

// Faculty pages
import FacultyDashboard from './pages/faculty/FacultyDashboard';

function RootRedirect() {
  const { user, profile, loading, mustChangePassword } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;
  if (mustChangePassword) return <Navigate to="/change-password" replace />;

  const redirectMap = { admin: '/admin', student: '/student', faculty: '/faculty' };
  const destination = redirectMap[profile?.role];
  return <Navigate to={destination || '/login'} replace />;
}

function ProtectedRoute({ children, roles }) {
  const { user, profile, loading, mustChangePassword } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (mustChangePassword) return <Navigate to="/change-password" replace />;

  if (roles && !roles.includes(profile?.role)) {
    const redirectMap = { admin: '/admin', student: '/student', faculty: '/faculty' };
    return <Navigate to={redirectMap[profile?.role] || '/login'} replace />;
  }

  return children;
}

function PublicRoute({ children }) {
  const { user, profile, loading, mustChangePassword } = useAuth();

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
      </div>
    );
  }

  if (user && !mustChangePassword && profile?.role) {
    const redirectMap = { admin: '/admin', student: '/student', faculty: '/faculty' };
    const destination = redirectMap[profile.role];
    if (destination) {
      return <Navigate to={destination} replace />;
    }
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      {/* Root redirect */}
      <Route path="/" element={<RootRedirect />} />

      {/* Public routes */}
      <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/change-password" element={<ChangePassword />} />

      {/* Admin routes */}
      <Route path="/admin" element={<ProtectedRoute roles={['admin']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="books" element={<ManageBooks />} />
        <Route path="users" element={<ManageUsers />} />
        <Route path="loans" element={<ManageLoans />} />
        <Route path="fines" element={<ManageFines />} />
        <Route path="reservations" element={<ManageReservations />} />
        <Route path="categories" element={<ManageCategories />} />
        <Route path="authors" element={<ManageAuthors />} />
        <Route path="settings" element={<SystemSettings />} />
        <Route path="audit" element={<AuditLogs />} />
        <Route path="reports" element={<Reports />} />
        <Route path="profile" element={<Profile />} />
        <Route path="notifications" element={<Notifications />} />
      </Route>

      {/* Student routes */}
      <Route path="/student" element={<ProtectedRoute roles={['student']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<StudentDashboard />} />
        <Route path="books" element={<BrowseBooks />} />
        <Route path="loans" element={<MyLoans />} />
        <Route path="fines" element={<MyFines />} />
        <Route path="reservations" element={<MyReservations />} />
        <Route path="reading-list" element={<ReadingList />} />
        <Route path="profile" element={<Profile />} />
        <Route path="notifications" element={<Notifications />} />
      </Route>

      {/* Faculty routes */}
      <Route path="/faculty" element={<ProtectedRoute roles={['faculty']}><DashboardLayout /></ProtectedRoute>}>
        <Route index element={<FacultyDashboard />} />
        <Route path="books" element={<BrowseBooks />} />
        <Route path="loans" element={<MyLoans />} />
        <Route path="fines" element={<MyFines />} />
        <Route path="reservations" element={<MyReservations />} />
        <Route path="reading-list" element={<ReadingList />} />
        <Route path="profile" element={<Profile />} />
        <Route path="notifications" element={<Notifications />} />
      </Route>

      {/* Default redirect */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
