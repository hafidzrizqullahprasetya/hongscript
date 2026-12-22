import * as React from 'react';
import {
  CalendarBlank,
  ChatCircleText,
  CloudCheck,
  CloudSlash,
  FilmSlate,
  FileText,
  Kanban,
  List,
  MagnifyingGlass,
  Package,
  SidebarSimple,
  UsersThree,
} from '@phosphor-icons/react';
import appIcon from '../../../../assets/app-icon.png';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

export type ShellSectionId =
  | 'breakdown'
  | 'stripboard'
  | 'calendar'
  | 'dood'
  | 'elements'
  | 'reports'
  | 'assistant';

export interface ShellNavItem {
  id: ShellSectionId;
  label: string;
  shortLabel: string;
  group: 'Produksi' | 'Keluaran & Sistem';
  icon: React.ComponentType<{ size?: number; weight?: 'regular' | 'bold' | 'fill' | 'duotone'; className?: string }>;
  primaryMobile?: boolean;
}

export const SHELL_NAV_ITEMS: ShellNavItem[] = [
  { id: 'breakdown', label: 'Breakdown Naskah', shortLabel: 'Breakdown', group: 'Produksi', icon: FilmSlate, primaryMobile: true },
  { id: 'stripboard', label: 'Papan Jadwal', shortLabel: 'Papan', group: 'Produksi', icon: Kanban, primaryMobile: true },
  { id: 'calendar', label: 'Kalender Syuting', shortLabel: 'Kalender', group: 'Produksi', icon: CalendarBlank, primaryMobile: true },
  { id: 'dood', label: 'Hari Kerja (DOOD)', shortLabel: 'DOOD', group: 'Produksi', icon: UsersThree },
  { id: 'elements', label: 'Katalog Elemen', shortLabel: 'Elemen', group: 'Produksi', icon: Package },
  { id: 'reports', label: 'Laporan PDF & CSV', shortLabel: 'Laporan', group: 'Keluaran & Sistem', icon: FileText },
  { id: 'assistant', label: 'Tanya HongFilms', shortLabel: 'Asisten', group: 'Keluaran & Sistem', icon: ChatCircleText, primaryMobile: true },
];

export interface AppShellProps {
  projectTitle: string;
  activeSection: ShellSectionId;
  onSelectSection: (section: ShellSectionId) => void;
  onOpenCommand: () => void;
  offlineBackupActive?: boolean;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  projectTitle,
  activeSection,
  onSelectSection,
  onOpenCommand,
  offlineBackupActive = false,
  headerActions,
  children,
}: AppShellProps) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const groups: Array<'Produksi' | 'Keluaran & Sistem'> = ['Produksi', 'Keluaran & Sistem'];
  const mobilePrimary = SHELL_NAV_ITEMS.filter((item) => item.primaryMobile);

  const renderNavList = (compact: boolean, closeOnSelect = false) => (
    <nav aria-label="Navigasi utama HongScript" className="grid gap-5 px-2.5 py-3">
      {groups.map((group) => (
        <div key={group} className="grid gap-1">
          {!compact && (
            <p className="px-2.5 pb-1 text-[11px] font-semibold text-[var(--sk-muted)]">
              {group}
            </p>
          )}
          {SHELL_NAV_ITEMS.filter((item) => item.group === group).map((item) => {
            const Icon = item.icon;
            const active = item.id === activeSection;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                aria-label={compact ? item.label : undefined}
                title={compact ? item.label : undefined}
                onClick={() => {
                  onSelectSection(item.id);
                  if (closeOnSelect) setMobileMenuOpen(false);
                }}
                className={cn(
                  'group relative flex min-h-11 w-full select-none items-center gap-2.5 rounded-[9px] px-2.5 text-sm transition-all sm:min-h-9',
                  compact && 'justify-center px-0',
                  active
                    ? 'tactile-control border-[var(--sk-accent-edge)] bg-gradient-to-b from-white to-[var(--sk-accent-tint)] font-semibold text-[var(--sk-ink)]'
                    : 'border border-transparent font-medium text-[var(--sk-muted)] hover:bg-white/65 hover:text-[var(--sk-ink)]',
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[var(--sk-accent)]"
                  />
                )}
                <Icon
                  size={18}
                  weight={active ? 'fill' : 'regular'}
                  className={cn(
                    'shrink-0',
                    active ? 'text-[var(--sk-accent)]' : 'text-[var(--sk-muted)] group-hover:text-[var(--sk-ink)]',
                  )}
                />
                {!compact && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="tactile-chassis flex min-h-dvh w-full flex-col sm:flex-row">
      {/* Tablet (compact icon rail) & Desktop (collapsible sidebar) */}
      <aside
        aria-label="Panel samping"
        className={cn(
          'hidden shrink-0 flex-col border-r border-[var(--sk-divider)] bg-gradient-to-b from-[var(--sk-chassis-top)] to-[var(--sk-chassis-bot)] sm:flex',
          'w-[72px] lg:transition-[width] lg:duration-150',
          collapsed ? 'lg:w-[72px]' : 'lg:w-60',
        )}
      >
        <div className="flex h-14 items-center justify-between gap-2 border-b border-[var(--sk-divider)] px-3">
          <div className={cn('flex min-w-0 items-center gap-2.5', collapsed && 'lg:mx-auto')}>
            <img
              src={appIcon}
              alt="Ikon HongScript"
              width={30}
              height={30}
              className="h-[30px] w-[30px] shrink-0 rounded-lg border border-[var(--sk-divider)] shadow-[var(--sk-shadow-control)]"
            />
            {!collapsed && (
              <div className="hidden min-w-0 lg:block">
                <p className="truncate text-sm font-bold tracking-[-0.01em] text-[var(--sk-ink)]">
                  HongScript
                </p>
                <p className="truncate text-[11px] text-[var(--sk-muted)]">{projectTitle}</p>
              </div>
            )}
          </div>
          <Button
            variant="ghost"
            size="icon"
            aria-label={collapsed ? 'Lebarkan bilah samping' : 'Ringkaskan bilah samping'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
            className="hidden lg:inline-flex"
          >
            <SidebarSimple size={18} weight="bold" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="sm:block lg:hidden">{renderNavList(true)}</div>
          <div className="hidden lg:block">{renderNavList(collapsed)}</div>
        </div>

        <div className="border-t border-[var(--sk-divider)] p-2.5">
          <div
            className={cn(
              'tactile-well flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-[var(--sk-muted)]',
              'justify-center lg:justify-start',
              collapsed && 'lg:justify-center',
            )}
            title={offlineBackupActive ? 'Backup lokal aktif (luring)' : 'Sinkron aktif + backup lokal'}
          >
            {offlineBackupActive ? (
              <CloudSlash size={16} weight="bold" aria-hidden="true" className="shrink-0 text-[var(--sk-warning)]" />
            ) : (
              <CloudCheck size={16} weight="bold" aria-hidden="true" className="shrink-0 text-[var(--sk-success)]" />
            )}
            {!collapsed && (
              <span className="hidden truncate lg:inline">
                {offlineBackupActive ? 'Backup lokal aktif' : 'Daring + backup lokal'}
              </span>
            )}
          </div>
        </div>
      </aside>

      {/* Main studio column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="safe-top sticky top-0 z-30 flex h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--sk-divider)] bg-gradient-to-b from-white to-[var(--sk-surface-bot)] px-3 shadow-[0_1px_2px_rgba(20,22,32,0.05)] sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            {/* Mobile labeled menu button (R-03: never bare unlabeled hamburger) */}
            <Button
              variant="default"
              size="sm"
              onClick={() => setMobileMenuOpen(true)}
              className="gap-1.5 sm:hidden"
              aria-label="Buka menu navigasi"
            >
              <List size={17} weight="bold" aria-hidden="true" />
              <span>Menu</span>
            </Button>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--sk-ink)] sm:text-[15px]">
                {projectTitle}
              </p>
              <p className="hidden truncate text-xs text-[var(--sk-muted)] sm:block">
                {SHELL_NAV_ITEMS.find((i) => i.id === activeSection)?.label}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={onOpenCommand}
              aria-label="Cari adegan atau perintah (Ctrl+K)"
              className="gap-2"
            >
              <MagnifyingGlass size={15} weight="bold" aria-hidden="true" />
              <span className="hidden sm:inline">Cari</span>
              <kbd className="tabular-code hidden rounded border border-[var(--sk-divider)] bg-[var(--sk-well)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--sk-muted)] md:inline">
                Ctrl+K
              </kbd>
            </Button>
            {headerActions}
          </div>
        </header>

        {/* Reserve bottom space on phone so bottom nav never covers content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 sm:pb-8">
          {children}
        </main>
      </div>

      {/* Phone bottom tab bar (4 primary destinations, >= 44px touch targets) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-[var(--sk-divider)] bg-gradient-to-b from-white to-[var(--sk-surface-bot)] px-1 py-1 shadow-[0_-2px_8px_rgba(20,22,32,0.08)] sm:hidden"
      >
        {mobilePrimary.map((item) => {
          const Icon = item.icon;
          const active = item.id === activeSection;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelectSection(item.id)}
              className={cn(
                'flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg px-1 text-[11px] font-semibold',
                active
                  ? 'bg-[var(--sk-accent-tint)] text-[var(--sk-accent-bot)]'
                  : 'text-[var(--sk-muted)]',
              )}
            >
              <Icon size={20} weight={active ? 'fill' : 'regular'} aria-hidden="true" />
              <span className="truncate">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile navigation drawer for all destinations */}
      <Drawer open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <DrawerContent side="left">
          <DrawerHeader>
            <div className="flex items-center gap-2.5">
              <img
                src={appIcon}
                alt="Ikon HongScript"
                width={28}
                height={28}
                className="h-7 w-7 rounded-lg border border-[var(--sk-divider)]"
              />
              <div>
                <DrawerTitle>HongScript</DrawerTitle>
                <DrawerDescription>{projectTitle}</DrawerDescription>
              </div>
            </div>
          </DrawerHeader>
          {renderNavList(false, true)}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
