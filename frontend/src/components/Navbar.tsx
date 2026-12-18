import { Link, useLocation } from 'react-router-dom';
import { Menu, MailPlus, History } from 'lucide-react';

interface NavbarProps {
  onOpenSidebar: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/generate': 'Generate Email',
  '/bulk': 'Bulk Generation',
  '/history': 'Email History',
  '/calendar': 'Google Calendar',
  '/settings': 'Settings',
};

export default function Navbar({ onOpenSidebar }: NavbarProps) {
  const { pathname } = useLocation();
  const pageTitle = ROUTE_TITLES[pathname] ?? 'Dashboard';
  const isOnGeneratePage = pathname === '/' || pathname === '/generate';

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenSidebar}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 lg:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
            Workspace
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
            {pageTitle}
          </h1>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {isOnGeneratePage ? (
          <Link
            to="/history"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <span>View History</span>
          </Link>
        ) : (
          <Link
            to="/generate"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
          >
            <MailPlus className="h-4 w-4" aria-hidden="true" />
            <span>New Email</span>
          </Link>
        )}
      </div>
    </header>
  );
}
