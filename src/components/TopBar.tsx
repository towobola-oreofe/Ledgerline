import { Moon, Plus, Sun } from 'lucide-react';
import type { AppView } from '../types/invoice';
import type { ColorPaletteId } from '../types/palette';
import { PalettePicker } from './PalettePicker';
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
  palette: ColorPaletteId;
  onSelectPalette: (palette: ColorPaletteId) => void;
  onLogIn: () => void;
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
  palette,
  onSelectPalette,
  onLogIn,
}: TopBarProps) {
  return (
    <header className="no-print sticky top-0 z-30 bg-white dark:bg-[#111827] border-b border-[#E2E6EC] dark:border-[#1F2937] transition-colors">
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-6 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('editor')}
          className="justify-self-start font-display text-[17px] sm:text-[19px] font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ledgerline
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex md:flex-1 lg:flex-none self-stretch items-center justify-center gap-6 lg:gap-10 xl:gap-12 text-[15px] font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative h-full flex items-center px-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0F172A] dark:text-[#F8FAFC] font-semibold'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-accent-bar"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Appearance controls, primary action, and user avatar */}
        <div className="justify-self-end flex items-center gap-1 sm:gap-2.5 shrink-0">
          <PalettePicker
            palette={palette}
            isDark={isDark}
            onSelectPalette={onSelectPalette}
          />

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:bg-[#F1F5F9] dark:hover:bg-[#1E293B] transition-colors shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {!isSignedIn && (
            <button
              type="button"
              onClick={onLogIn}
              className="hidden md:inline-flex items-center px-2.5 py-2 text-[15px] font-medium text-[#475569] dark:text-[#CBD5E1] hover:text-[#0F172A] dark:hover:text-[#F8FAFC] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Log in
            </button>
          )}

          <button
            type="button"
            onClick={onNewInvoice}
            aria-label="New Invoice"
            className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-4 py-2 text-[13px] sm:text-[15px] font-medium text-accent-fg bg-accent rounded-lg hover:bg-accent-hover transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="sm:hidden">New</span>
            <span className="hidden sm:inline">New Invoice</span>
          </button>

          {isSignedIn && (
            <button
              type="button"
              onClick={() => onNavigate('profile')}
              title={userName ? `Profile (${userName})` : 'Profile'}
              aria-label="Open profile"
              className={`rounded-full p-0.5 transition-all shrink-0 cursor-pointer ${
                activeView === 'profile'
                  ? 'ring-2 ring-accent-bar'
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
        className="md:hidden flex items-center justify-center px-2 border-t border-[#E2E6EC] dark:border-[#1F2937] overflow-x-auto"
      >
        <div className="flex flex-1 items-center justify-evenly">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative px-2 py-2.5 text-[13.5px] font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#0F172A] dark:text-[#F8FAFC] font-semibold'
                    : 'text-[#64748B] dark:text-[#94A3B8]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-1 right-1 h-[2px] bg-accent-bar"
                  />
                )}
              </button>
            );
          })}
        </div>
        {!isSignedIn && (
          <button
            type="button"
            onClick={onLogIn}
            className="relative ml-1 pl-3 pr-2 py-2.5 border-l border-[#E2E6EC] dark:border-[#1F2937] text-[13.5px] font-semibold text-accent-text whitespace-nowrap shrink-0 cursor-pointer"
          >
            Log in
          </button>
        )}
      </nav>
    </header>
  );
}
