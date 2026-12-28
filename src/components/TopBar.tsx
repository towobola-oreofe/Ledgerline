import { Moon, Plus, Sun } from 'lucide-react';
import type { AppView } from '../types/invoice';
import { UserAvatar } from './UserAvatar';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onNewInvoice: () => void;
  isSignedIn: boolean;
  userAvatarSrc: string;
  userName: string;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: AppView; label: string }[] = [
  { id: 'invoices', label: 'Invoices' },
  { id: 'editor', label: 'Editor' },
  { id: 'clients', label: 'Clients' },
  { id: 'profile', label: 'Profile' },
];

export function TopBar({
  activeView,
  onNavigate,
  onNewInvoice,
  isSignedIn,
  userAvatarSrc,
  userName,
  isDark,
  onToggleTheme,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 bg-white dark:bg-[#111827] border-b border-[#E2E6EC] dark:border-[#1F2937] transition-colors">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('editor')}
          className="font-display text-lg font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ledgerline
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden sm:flex items-center gap-6 lg:gap-8 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0F172A] dark:text-[#F8FAFC] font-semibold'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1D4ED8] dark:bg-[#3B82F6]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme toggle, primary action, and user avatar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onNewInvoice}
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#1D4ED8] dark:bg-[#2563EB] rounded-lg hover:bg-[#1E40AF] dark:hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Invoice</span>
          </button>

          {isSignedIn && (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              title={userName ? `Profile (${userName})` : 'Profile'}
              aria-label="Open profile"
              className={`rounded-full p-0.5 transition-all shrink-0 cursor-pointer ${
                activeView === 'profile'
                  ? 'ring-2 ring-[#1D4ED8] dark:ring-[#3B82F6]'
                  : 'ring-1 ring-[#E2E6EC] dark:ring-[#334155] hover:ring-[#CBD2DC] dark:hover:ring-[#475569]'
              }`}
            >
              <UserAvatar
                src={userAvatarSrc}
                name={userName}
                sizeClass="w-8 h-8"
                textClass="text-[11px]"
              />
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden flex items-center gap-1 px-4 border-t border-[#E2E6EC] dark:border-[#1F2937] overflow-x-auto"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'text-[#0F172A] dark:text-[#F8FAFC] font-semibold'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#1D4ED8] dark:bg-[#3B82F6]"
                />
              )}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
