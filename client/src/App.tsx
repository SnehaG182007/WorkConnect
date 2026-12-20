import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';
import { AboutContactPage } from './pages/AboutContactPage';
import { EmployerAuthPage } from './pages/EmployerAuthPage';
import { EmployerDashboard } from './pages/EmployerDashboard';
import { EmployerProfilePage } from './pages/EmployerProfilePage';
import { JobDetailsPage } from './pages/JobDetailsPage';
import { JobListingsPage } from './pages/JobListingsPage';
import { LandingPage } from './pages/LandingPage';
import { MyApplicationsPage } from './pages/MyApplicationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { PostJobPage } from './pages/PostJobPage';
import { WorkerAuthPage } from './pages/WorkerAuthPage';
import { WorkerDashboard } from './pages/WorkerDashboard';
import { WorkerProfilePage } from './pages/WorkerProfilePage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <LanguageProvider>
          <ToastProvider>
            <div className="flex min-h-screen flex-col bg-[#F5F8F6] text-[#17324D]">
              <Navbar />
              <main className="flex-1">
                <Routes>
                  {/* 1. Landing Page */}
                  <Route path="/" element={<LandingPage />} />

                  {/* 2 & 3. Auth Pages */}
                  <Route path="/worker/auth" element={<WorkerAuthPage />} />
                  <Route path="/employer/auth" element={<EmployerAuthPage />} />

                  {/* 4. Worker Dashboard */}
                  <Route
                    path="/worker/dashboard"
                    element={
                      <ProtectedRoute allowed="worker">
                        <WorkerDashboard />
                      </ProtectedRoute>
                    }
                  />

                  {/* 5. Employer Dashboard */}
                  <Route
                    path="/employer/dashboard"
                    element={
                      <ProtectedRoute allowed="employer">
                        <EmployerDashboard />
                      </ProtectedRoute>
                    }
                  />

                  {/* 6 & 7. Job Listings & Job Details */}
                  <Route path="/jobs" element={<JobListingsPage />} />
                  <Route
                    path="/jobs/post"
                    element={
                      <ProtectedRoute allowed="employer">
                        <PostJobPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/jobs/:id/edit"
                    element={
                      <ProtectedRoute allowed="employer">
                        <PostJobPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/jobs/:id" element={<JobDetailsPage />} />

                  {/* 9. My Applications */}
                  <Route
                    path="/worker/applications"
                    element={
                      <ProtectedRoute allowed="worker">
                        <MyApplicationsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* 10 & 11. Profiles */}
                  <Route
                    path="/worker/profile"
                    element={
                      <ProtectedRoute allowed="worker">
                        <WorkerProfilePage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/employer/profile"
                    element={
                      <ProtectedRoute allowed="employer">
                        <EmployerProfilePage />
                      </ProtectedRoute>
                    }
                  />

                  {/* 12. About & Contact */}
                  <Route path="/about" element={<AboutContactPage />} />

                  {/* 404 */}
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </main>
              <Footer />
            </div>
          </ToastProvider>
        </LanguageProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
