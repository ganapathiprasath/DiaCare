import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import AppLayout from './layouts/AppLayout';
import LandingPage from './pages/LandingPage';
import Login from './pages/Login';
import Register from './pages/Register';
import RoleSetup from './pages/RoleSetup';
import Dashboard from './pages/Dashboard';
import GlucoseMonitor from './pages/GlucoseMonitor';
import DietPlanner from './pages/DietPlanner';
import MedicineManager from './pages/MedicineManager';
import CaretakerDashboard from './pages/CaretakerDashboard';
import WaterTracker from './pages/WaterTracker';
import Reports from './pages/Reports';
import Appointments from './pages/Appointments';
import Profile from './pages/Profile';
import SettingsPage from './pages/SettingsPage';
import AiAssistant from './pages/AiAssistant';

function ProtectedRoute({ children, allowRoles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'unassigned') return <Navigate to="/setup" replace />;
  if (allowRoles && !allowRoles.includes(user.role)) {
    return <Navigate to={user.role === 'caretaker' ? '/caretaker-dashboard' : '/dashboard'} replace />;
  }
  return children;
}

function SetupRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/setup"
            element={
              <SetupRoute>
                <RoleSetup />
              </SetupRoute>
            }
          />

          <Route
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/glucose"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <GlucoseMonitor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/diet"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <DietPlanner />
                </ProtectedRoute>
              }
            />
            <Route
              path="/ai-assistant"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <AiAssistant />
                </ProtectedRoute>
              }
            />
            <Route
              path="/medicines"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <MedicineManager />
                </ProtectedRoute>
              }
            />
            <Route
              path="/caretaker"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <CaretakerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/caretaker-dashboard"
              element={
                <ProtectedRoute allowRoles={['caretaker']}>
                  <CaretakerDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/water"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <WaterTracker />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/appointments"
              element={
                <ProtectedRoute allowRoles={['patient']}>
                  <Appointments />
                </ProtectedRoute>
              }
            />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
