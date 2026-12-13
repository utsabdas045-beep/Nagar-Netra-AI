import { DATA_LABEL } from '../services/apiConfig';
import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Compass,
  FilePlus2,
  GitCompareArrows,
  Home,
  LayoutDashboard,
  Map as MapIcon,
  Menu,
  SearchCheck,
  ShieldCheck,
  X,
} from 'lucide-react';
import { PageId } from '../types/hazard';

interface AppShellProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
  pendingCount: number;
  children: React.ReactNode;
}

interface NavItem {
  id: PageId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Overview' | 'Citizen & GIS' | 'Emergency Routing' | 'Operations';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'landing', label: 'Platform Overview', icon: Home, group: 'Overview' },
  { id: 'dashboard', label: 'Main Dashboard', icon: LayoutDashboard, group: 'Overview' },
  { id: 'report', label: 'Report a Hazard', icon: FilePlus2, group: 'Citizen & GIS' },
  { id: 'map', label: 'Live Hazard Map', icon: MapIcon, group: 'Citizen & GIS' },
  { id: 'tracking', label: 'Track Report', icon: SearchCheck, group: 'Citizen & GIS' },
  { id: 'planner', label: 'Emergency Route Planner', icon: Compass, group: 'Emergency Routing' },
  { id: 'comparison', label: 'Route Comparison', icon: GitCompareArrows, group: 'Emergency Routing' },
  { id: 'admin', label: 'Admin Operations', icon: ShieldCheck, group: 'Operations' },
];

const PAGE_TITLES: Record<PageId, { section: string; title: string }> = {
  landing: { section: 'Overview', title: 'Platform Overview' },
  dashboard: { section: 'Intelligence', title: 'Urban Safety Command Dashboard' },
  report: { section: 'Citizen Intake', title: 'Report a Road Hazard' },
  map: { section: 'GIS Intelligence', title: 'Live Hazard Map' },
  planner: { section: 'Routing', title: 'Emergency Route Planner' },
  comparison: { section: 'Routing', title: 'Route Comparison & Risk Scoring' },
  admin: { section: 'Operations', title: 'Admin Verification Console' },
  tracking: { section: 'Citizen Portal', title: 'Report Status Tracking' },
};

export const AppShell: React.FC<AppShellProps> = ({
  currentPage,
  onNavigate,
  pendingCount,
  children,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Landing page uses the crisp 3-zone top bar contract without a persistent sidebar
  if (currentPage === 'landing') {
    return (
      <div className="min-h-screen bg-[#0B1220] text-slate-100 flex flex-col">
        <header className="sticky top-0 z-40 bg-[#0B1220]/90 backdrop-blur-md border-b border-white/[0.08]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B82F6] rounded"
            >
              NagarNetraAI
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300"
            >
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={() => handleNav('map')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hazard Map
              </button>
              <button
                type="button"
                onClick={() => handleNav('planner')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Route Planner
              </button>
              <button
                type="button"
                onClick={() => handleNav('tracking')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Track Report
              </button>
              <button
                type="button"
                onClick={() => handleNav('admin')}
                className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Admin
              </button>
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNav('report')}
                className="px-4 py-2 text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Report Hazard
              </button>
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen((v) => !v)}
                className="md:hidden p-2 text-slate-300 hover:text-white rounded-lg border border-white/10"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {mobileMenuOpen && (
            <div className="md:hidden border-t border-white/[0.08] bg-[#111C2E] px-4 py-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-200 hover:bg-white/[0.06] rounded-lg transition-colors text-left"
                  >
                    <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </header>

        <main className="flex-1">{children}</main>
      </div>
    );
  }

  const groups: NavItem['group'][] = ['Overview', 'Citizen & GIS', 'Emergency Routing', 'Operations'];
  const headerInfo = PAGE_TITLES[currentPage];

  return (
    <div className="min-h-screen bg-[#0B1220] text-slate-100 flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#111C2E] border-r border-white/[0.08] z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.08]">
          <button
            type="button"
            onClick={() => handleNav('landing')}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2.5"
          >
            <Activity className="w-5 h-5 text-[#3B82F6]" />
            <span>NagarNetraAI</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6" aria-label="Workspace navigation">
          {groups.map((group) => (
            <div key={group}>
              <div className="px-3 mb-2 text-xs font-medium text-slate-400">
                {group}
              </div>
              <div className="space-y-1">
                {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                  const Icon = item.icon;
                  const active = currentPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNav(item.id)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#3B82F6]/15 text-white border border-[#3B82F6]/40'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.05] border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? 'text-[#3B82F6]' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {item.id === 'admin' && pendingCount > 0 && (
                        <span className="text-xs font-mono tabular-nums text-amber-400 ml-2 shrink-0">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/[0.08] text-xs text-slate-400 space-y-1.5">
          <div className="flex items-center gap-2 text-slate-300 font-medium">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Prototype Decision Support</span>
          </div>
          <p className="leading-relaxed text-slate-400">
            {DATA_LABEL}. Not an official dispatch system.
          </p>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-[#111C2E] border-r border-white/[0.08] flex flex-col h-full z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.08]">
              <span className="text-base font-bold text-white flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#3B82F6]" />
                NagarNetraAI
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-400 hover:text-white rounded-lg"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {groups.map((group) => (
                <div key={group}>
                  <div className="px-3 mb-1.5 text-xs font-medium text-slate-400">
                    {group}
                  </div>
                  <div className="space-y-1">
                    {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
                      const Icon = item.icon;
                      const active = currentPage === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNav(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium rounded-lg ${
                            active
                              ? 'bg-[#3B82F6]/15 text-white border border-[#3B82F6]/40'
                              : 'text-slate-300 hover:text-white hover:bg-white/[0.05]'
                          }`}
                        >
                          <span className="flex items-center gap-3">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span>{item.label}</span>
                          </span>
                          {item.id === 'admin' && pendingCount > 0 && (
                            <span className="text-xs font-mono tabular-nums text-amber-400">
                              {pendingCount}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 h-16 bg-[#0B1220]/90 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-300 hover:text-white rounded-lg border border-white/10 shrink-0"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-400 whitespace-nowrap">
                {headerInfo.section}
              </span>
              <span className="hidden sm:inline text-slate-600" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-white truncate">{headerInfo.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-slate-400 font-mono">
              {DATA_LABEL}
            </span>
            <button
              type="button"
              onClick={() => handleNav('report')}
              className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Report Hazard
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <footer className="border-t border-white/[0.08] px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-400">
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p>
              NagarNetraAI is a prototype decision-support platform and is not an official emergency dispatch service.
            </p>
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className="text-slate-300 hover:text-white whitespace-nowrap shrink-0 text-left sm:text-right cursor-pointer"
            >
              Return to Overview
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
};
