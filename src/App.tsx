import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Code2,
  Database,
  LayoutDashboard,
  Menu,
  TerminalSquare,
  Users,
  X,
} from 'lucide-react';
import { CompilerOutputPage } from './pages/CompilerOutputPage';
import { CompilerStudioPage } from './pages/CompilerStudioPage';
import { DatabaseRecordsPage } from './pages/DatabaseRecordsPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { OverviewPage } from './pages/OverviewPage';
import { AppointmentsPage } from './pages/AppointmentsPage';
import { PatientsPage } from './pages/PatientsPage';
import { SAMPLE_PROGRAMS, type CompilationResponse, type NavPage } from './types';

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'studio', label: 'Compiler Studio', icon: Code2 },
  { id: 'patients', label: 'Patient Management', icon: Users },
  { id: 'appointments', label: 'Appointment Management', icon: CalendarClock },
  { id: 'output', label: 'Compiler Output', icon: TerminalSquare },
  { id: 'database', label: 'Database Records', icon: Database },
  { id: 'docs', label: 'Documentation', icon: BookOpen },
];

export default function App() {
  const [activePage, setActivePage] = useState<NavPage>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sourceCode, setSourceCode] = useState<string>(SAMPLE_PROGRAMS[0].code);
  const [lastResult, setLastResult] = useState<CompilationResponse | null>(null);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [now, setNow] = useState(() => new Date());
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const evtSource = new EventSource('/api/events');
    evtSource.addEventListener('connected', () => setLiveConnected(true));
    evtSource.addEventListener('db-update', () => {
      setRefreshSignal((prev) => prev + 1);
    });
    evtSource.onerror = () => {
      setLiveConnected(false);
    };
    return () => {
      evtSource.close();
    };
  }, []);

  const triggerRefresh = () => setRefreshSignal((prev) => prev + 1);

  const handleLoadIntoStudio = (code: string) => {
    setSourceCode(code);
    setActivePage('studio');
    setMobileMenuOpen(false);
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  const formattedDateTime = now.toLocaleString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return (
    <div className="min-h-screen flex bg-[#F4F7FB] text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 shrink-0 bg-[#142B4A] text-slate-100 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Logo */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              setActivePage('overview');
              setMobileMenuOpen(false);
            }}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <div className="w-8 h-8 rounded-lg bg-[#2878D0] flex items-center justify-center shrink-0">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="w-4 h-4 text-white"
                aria-hidden="true"
              >
                <path d="M9 6L4 12l5 6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M15 6l5 6-5 6" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 9v6M9.5 12h5" strokeLinecap="round" />
              </svg>
            </div>
            <span className="text-base font-bold tracking-tight text-white whitespace-nowrap">
              MediCompiler
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden text-slate-300 hover:text-white p-1"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActivePage(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#2878D0] text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-4 py-4 border-t border-white/10 text-[11px] text-slate-400">
          Hospital Workflow DSL Engine
          <div className="text-slate-500 mt-0.5">SQLite Persistent Storage</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-[#142B4A] whitespace-nowrap">MediCompiler</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="text-slate-600 font-medium truncate">{activeNavMeta.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-5 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
              <Activity className={`w-3.5 h-3.5 ${liveConnected ? 'text-emerald-600' : 'text-slate-400'}`} />
              <span>{liveConnected ? 'Live SQLite Sync' : 'SQLite Ready'}</span>
            </div>

            <div className="hidden sm:block text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
              {formattedDateTime}
            </div>

            <div className="flex items-center gap-2.5 pl-4 border-l border-slate-200">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/avatar_clinical_admin_1796314596235.jpg"
                  alt="Dr. Kaviya M."
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#142B4A] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                  KM
                </div>
              )}
              <div className="hidden sm:block text-left leading-tight">
                <div className="text-xs font-semibold text-slate-900 whitespace-nowrap">
                  Dr. Kaviya M.
                </div>
                <div className="text-[11px] text-slate-500 whitespace-nowrap">
                  Clinical Systems
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Active Page Viewport */}
        <main className="flex-1 p-4 sm:p-6 overflow-y-auto">
          <div className="max-w-7xl mx-auto">
            {activePage === 'overview' && (
              <OverviewPage
                onNavigate={setActivePage}
                refreshSignal={refreshSignal}
                onDataMutated={triggerRefresh}
              />
            )}
            {activePage === 'studio' && (
              <CompilerStudioPage
                sourceCode={sourceCode}
                onSourceCodeChange={setSourceCode}
                lastResult={lastResult}
                onResultChange={setLastResult}
                onDataMutated={triggerRefresh}
                onOpenOutputPage={() => setActivePage('output')}
              />
            )}
            {activePage === 'patients' && (
              <PatientsPage refreshSignal={refreshSignal} onDataMutated={triggerRefresh} />
            )}
            {activePage === 'appointments' && (
              <AppointmentsPage refreshSignal={refreshSignal} onDataMutated={triggerRefresh} />
            )}
            {activePage === 'output' && (
              <CompilerOutputPage
                lastResult={lastResult}
                sourceCode={sourceCode}
                refreshSignal={refreshSignal}
                onLoadIntoStudio={handleLoadIntoStudio}
              />
            )}
            {activePage === 'database' && (
              <DatabaseRecordsPage refreshSignal={refreshSignal} onDataMutated={triggerRefresh} />
            )}
            {activePage === 'docs' && (
              <DocumentationPage onLoadIntoStudio={handleLoadIntoStudio} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
