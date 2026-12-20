import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Briefcase, Globe, LogOut, Menu, User as UserIcon, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { apiRequest } from '../lib/api';
import { stopSpeaking } from '../lib/speech';
import type { NotificationItem } from '../types';

export function Navbar() {
  const { user, logout } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const isWorker = user?.role === 'worker' || user?.role === 'both';
  const isEmployer = user?.role === 'employer' || user?.role === 'both';

  useEffect(() => {
    stopSpeaking();
    if (!user) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    apiRequest<{ notifications: NotificationItem[]; unreadCount: number }>('/notifications')
      .then((res) => {
        setNotifications(res.notifications);
        setUnreadCount(res.unreadCount);
      })
      .catch(() => {});
  }, [user, location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await apiRequest('/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const dashboardPath =
    user?.role === 'employer'
      ? '/employer/dashboard'
      : user?.role === 'worker' || user?.role === 'both'
      ? '/worker/dashboard'
      : '/';

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5 text-[#17324D]">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#16804A] text-white shadow-sm">
            <Briefcase className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-lg font-extrabold leading-tight tracking-tight text-[#17324D]">
              WorkConnect
            </span>
            <span className="hidden text-[11px] font-medium text-slate-600 sm:block">
              {t.tagline}
            </span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1.5 lg:flex" aria-label="Main navigation">
          <Link
            to="/jobs"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-[#17324D] hover:bg-[#F5F8F6] hover:text-[#16804A]"
          >
            {t.navJobs}
          </Link>

          {user && (
            <Link
              to={dashboardPath}
              className="rounded-lg px-3 py-2 text-sm font-semibold text-[#17324D] hover:bg-[#F5F8F6] hover:text-[#16804A]"
            >
              {t.navDashboard}
            </Link>
          )}

          {isWorker && (
            <Link
              to="/worker/applications"
              className="rounded-lg px-3 py-2 text-sm font-semibold text-[#17324D] hover:bg-[#F5F8F6] hover:text-[#16804A]"
            >
              {t.navApplications}
            </Link>
          )}

          {isEmployer && (
            <>
              {user?.role === 'both' && (
                <Link
                  to="/employer/dashboard"
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[#17324D] hover:bg-[#F5F8F6] hover:text-[#16804A]"
                >
                  Employer Hub
                </Link>
              )}
              <Link
                to="/jobs/post"
                className="rounded-lg bg-[#16804A] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#11663B]"
              >
                {t.navPostJob}
              </Link>
            </>
          )}

          <Link
            to="/about"
            className="rounded-lg px-3 py-2 text-sm font-semibold text-[#17324D] hover:bg-[#F5F8F6] hover:text-[#16804A]"
          >
            {t.navAbout}
          </Link>
        </nav>

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'kn' : 'en')}
            aria-label="Switch language between English and Kannada"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-[#F5F8F6] px-3 py-1.5 text-sm font-semibold text-[#17324D] hover:border-[#16804A] hover:text-[#16804A]"
          >
            <Globe className="h-4 w-4 text-[#16804A]" />
            <span>{language === 'en' ? 'ಕನ್ನಡ' : 'English'}</span>
          </button>

          {user && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Notifications"
                className="relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-slate-200 bg-white text-[#17324D] hover:bg-slate-50"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-600 px-1 text-xs font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed left-4 right-4 top-16 z-50 rounded-xl border border-slate-200 bg-white p-3 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-80">
                  <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-sm font-bold text-[#17324D]">Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-[#16804A] hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-4 text-center text-xs text-slate-500">No notifications yet.</p>
                  ) : (
                    <ul className="max-h-72 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <li
                          key={n.id}
                          className={`rounded-lg p-2.5 text-xs ${
                            n.isRead ? 'bg-slate-50 text-slate-600' : 'bg-emerald-50/70 text-[#17324D]'
                          }`}
                        >
                          <p className="font-bold">{n.title}</p>
                          <p className="mt-0.5 leading-snug">{n.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="hidden items-center gap-2 lg:flex">
            {!user ? (
              <>
                <Link
                  to="/worker/auth"
                  className="rounded-lg border border-[#16804A] px-3.5 py-2 text-sm font-semibold text-[#16804A] hover:bg-emerald-50"
                >
                  {t.navWorkerLogin}
                </Link>
                <Link
                  to="/employer/auth"
                  className="rounded-lg bg-[#17324D] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#0F2235]"
                >
                  {t.navEmployerLogin}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={isWorker && user.role !== 'employer' ? '/worker/profile' : '/employer/profile'}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-[#17324D] hover:bg-slate-50"
                >
                  <UserIcon className="h-4 w-4 text-[#16804A]" />
                  <span>{user.fullName.split(' ')[0]}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{t.navLogout}</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-slate-200 text-[#17324D] lg:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2">
            <Link
              to="/jobs"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
            >
              {t.navJobs}
            </Link>
            {user && (
              <Link
                to={dashboardPath}
                onClick={() => setMobileOpen(false)}
                className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
              >
                {t.navDashboard}
              </Link>
            )}
            {isWorker && (
              <>
                <Link
                  to="/worker/applications"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
                >
                  {t.navApplications}
                </Link>
                <Link
                  to="/worker/profile"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
                >
                  {t.navProfile} ({t.forWorkers})
                </Link>
              </>
            )}
            {isEmployer && (
              <>
                <Link
                  to="/employer/dashboard"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
                >
                  Employer Dashboard
                </Link>
                <Link
                  to="/jobs/post"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#16804A] px-4 py-3 text-base font-semibold text-white"
                >
                  {t.navPostJob}
                </Link>
                <Link
                  to="/employer/profile"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
                >
                  {t.navProfile} ({t.forEmployers})
                </Link>
              </>
            )}
            <Link
              to="/about"
              onClick={() => setMobileOpen(false)}
              className="rounded-xl px-4 py-3 text-base font-semibold text-[#17324D] hover:bg-[#F5F8F6]"
            >
              {t.navAbout}
            </Link>
            {!user ? (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Link
                  to="/worker/auth"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl border border-[#16804A] px-4 py-3 text-center text-base font-semibold text-[#16804A]"
                >
                  {t.navWorkerLogin}
                </Link>
                <Link
                  to="/employer/auth"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#17324D] px-4 py-3 text-center text-base font-semibold text-white"
                >
                  {t.navEmployerLogin}
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-left text-base font-semibold text-red-700"
              >
                {t.navLogout}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
