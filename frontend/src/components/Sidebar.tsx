import { NavLink } from 'react-router-dom';
import {
  Calendar,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  MailPlus,
  Send,
  Settings,
  X,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/generate', label: 'Generate Email', icon: MailPlus, end: false },
  { to: '/bulk', label: 'Bulk Generation', icon: FileSpreadsheet, end: false },
  { to: '/history', label: 'Email History', icon: History, end: false },
  { to: '/calendar', label: 'Google Calendar', icon: Calendar, end: false },
  { to: '/settings', label: 'Settings', icon: Settings, end: false },
];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {

  return (
    <>
      {/* Mobile / tablet backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Primary navigation"
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#0B162C] text-slate-200 border-r border-slate-800/80 transition-transform duration-200 ease-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between px-5 border-b border-slate-800/80">
          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-3 min-w-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-md"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white shadow-xs">
              <Send className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-sm font-semibold tracking-tight text-white leading-tight truncate">
              Cold Outreach Personaliser
            </span>
          </NavLink>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={onClose}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 transition-colors ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-400 group-hover:text-slate-200'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* User Profile Section */}
        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center gap-3 rounded-lg bg-slate-900/60 px-3 py-2.5 border border-slate-800/80">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
              H
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-white truncate">
                Harini
              </p>
              <p className="text-xs text-slate-400 truncate">
                Outreach Workspace
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
