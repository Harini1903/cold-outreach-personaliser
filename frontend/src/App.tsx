import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar';
import NotificationContainer from './components/Notification';
import Sidebar from './components/Sidebar';
import { AuthContext, useAuthState } from './hooks/useAuth';
import { NotificationContext, useNotificationState } from './hooks/useNotification';
import AuthPage from './pages/AuthPage';
import BulkGeneration from './pages/BulkGeneration';
import Dashboard from './pages/Dashboard';
import EmailHistory from './pages/EmailHistory';
import GenerateEmail from './pages/GenerateEmail';
import GoogleCalendar from './pages/GoogleCalendar';
import Settings from './pages/Settings';

function AuthenticatedShell() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex min-h-screen flex-col lg:pl-64">
        <Navbar onOpenSidebar={() => setSidebarOpen(true)} />

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-[1440px]">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/generate" element={<GenerateEmail />} />
              <Route path="/bulk" element={<BulkGeneration />} />
              <Route path="/history" element={<EmailHistory />} />
              <Route path="/calendar" element={<GoogleCalendar />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
        </main>
      </div>

      <NotificationContainer />
    </div>
  );
}

function SessionLoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 text-slate-600">
      <div className="flex items-center gap-2.5 text-sm font-medium">
        <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
        <span>Loading workspace...</span>
      </div>
    </div>
  );
}

export default function App() {
  const authValue = useAuthState();
  const notificationValue = useNotificationState();

  return (
    <AuthContext.Provider value={authValue}>
      <NotificationContext.Provider value={notificationValue}>
        <BrowserRouter>
          {authValue.isLoading ? (
            <SessionLoadingScreen />
          ) : authValue.user ? (
            <AuthenticatedShell />
          ) : (
            <AuthPage />
          )}
        </BrowserRouter>
      </NotificationContext.Provider>
    </AuthContext.Provider>
  );
}
