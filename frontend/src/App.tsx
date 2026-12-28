import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { ClinicsSlotsPage } from './pages/ClinicsSlotsPage';
import { ImpactDashboardPage } from './pages/ImpactDashboardPage';
import { LoginRegisterPage } from './pages/LoginRegisterPage';
import { MyBookingsPage } from './pages/MyBookingsPage';
import { StaffQueuePage } from './pages/StaffQueuePage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-slate-50 text-slate-900">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<ClinicsSlotsPage />} />
              <Route path="/auth" element={<LoginRegisterPage />} />
              <Route
                path="/bookings"
                element={
                  <ProtectedRoute>
                    <MyBookingsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/staff"
                element={
                  <ProtectedRoute allowedRoles={['clinic_staff']}>
                    <StaffQueuePage />
                  </ProtectedRoute>
                }
              />
              <Route path="/impact" element={<ImpactDashboardPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
