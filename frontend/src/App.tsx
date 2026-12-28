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
        <div className="flex min-h-screen flex-col bg-[#F8F7F4] text-[#18181B]">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<ClinicsSlotsPage />} />
              <Route path="/auth" element={<LoginRegisterPage />} />
              <Route
                path="/bookings"
                element={
                  <ProtectedRoute allowedRoles={['patient']}>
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
              <Route
                path="/impact"
                element={
                  <ProtectedRoute>
                    <ImpactDashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <footer className="mt-12 border-t border-[#E5E2DA] bg-[#F8F7F4]">
            <div className="mx-auto flex max-w-6xl flex-col justify-between gap-2 px-4 py-5 text-xs text-[#71717A] sm:flex-row sm:items-center sm:px-6">
              <p>
                <span className="font-semibold text-[#52525B]">AfyaQueue</span> — SDG 3.8
                Community Clinic Slot & Queue Scheduling
              </p>
              <p>Scheduling demonstration using invented data only. Not for clinical diagnosis.</p>
            </div>
          </footer>
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
