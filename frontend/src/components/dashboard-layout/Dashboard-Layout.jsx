import { useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar'
import { AppSidebar } from '@/components/layout/app-sidebar'
import { Separator } from '@/components/ui/separator'
import { Toaster } from "@/components/ui/sonner"
import { BreadcrumbContext } from '@/components/layout/breadcrumb-context'
import PipelineBar from '@/components/layout/PipelineBar';
import GlobalSearch from '@/components/layout/GlobalSearch';
import { ChevronRight, Bell } from 'lucide-react';

import { CompanyProvider } from '@/features/company/context/CompanyProvider.jsx';
import { useApps } from '@/hooks/useApps';
import { getAppMeta } from '@/config/apps';
import {
  SMART_RECRUITMENT, appCodeForPath, getLastApp, setLastApp, isAppAccessible,
} from '@/utils/apps';

const BREADCRUMB_MAP = {
  '/dashboard':                  ['Workspace', 'Dashboard'],
  '/candidate-pipeline':         ['Workspace', 'Candidate Pipeline'],
  '/sourcing/job-management':    ['Sourcing', 'Job Management'],
  '/sourcing/source-management': ['Sourcing', 'Source Management'],
  '/sourcing/talent-pool':       ['Sourcing', 'Talent Pool'],
  '/sourcing/source-candidate':  ['Sourcing', 'Search & Outreach'],
  '/selection/ai-screening':     ['Selection', 'AI Screening'],
  '/selection/background-check': ['Selection', 'Background Check'],
  '/selection/report':           ['Selection', 'Report'],
  '/settings':                   ['Insights', 'Settings'],
  '/settings/account':           ['Settings', 'Account'],
  '/profile':                    ['Workspace', 'Profile'],
  '/report-candidate':           ['Report Candidate'],
  '/people/beranda':             ['People Hub', 'Beranda'],
  '/people/karyawan':            ['People Hub', 'Karyawan'],
  '/people/dashboard':           ['People Hub', 'Dashboard'],
  '/people/pengaturan': ['People Hub', 'Pengaturan'],
  '/people/pengingat': ['People Hub', 'Pengingat'],
  '/people/impor': ['People Hub', 'Impor Excel'],
  '/people/scan': ['People Hub', 'Scan Dokumen'],
  '/attendance/beranda':    ['Attendance', 'Beranda'],
  '/attendance/dashboard':  ['Attendance', 'Dashboard'],
  '/attendance/rekap':      ['Attendance', 'Rekap karyawan'],
  '/attendance/pengaturan': ['Attendance', 'Pengaturan'],
  '/attendance/impor': ['Attendance', 'Impor mesin absensi'],
  '/attendance/cuti': ['Attendance', 'Cuti & saldo'],
  '/ask-hr':           ['Ask HR', 'Tanya HR'],
  '/ask-hr/library':   ['Ask HR', 'Pustaka kebijakan'],
  '/ask-hr/upload':    ['Ask HR', 'Unggah dokumen'],
  '/ask-hr/queue':     ['Ask HR', 'Antrian HR'],
  '/ask-hr/assistant': ['Ask HR', 'Asisten HR'],
  '/ask-hr/analytics': ['Ask HR', 'Analitik pertanyaan'],
  '/ask-hr/settings':  ['Ask HR', 'Pengaturan'],
} 

function resolveBreadcrumbs(pathname) {
  if (BREADCRUMB_MAP[pathname]) return BREADCRUMB_MAP[pathname]
  if (/^\/people\/karyawan\/[^/]+$/.test(pathname)) return ['People Hub', 'Karyawan', 'Profil 360']
  if (/^\/attendance\/rekap\/[^/]+$/.test(pathname)) return ['Attendance', 'Rekap karyawan', 'Detail']
  const pathApp = appCodeForPath(pathname)
  if (pathApp && pathApp !== SMART_RECRUITMENT) return [getAppMeta(pathApp).shortName, 'Overview']
  if (/^\/candidate-pipeline\/\d+$/.test(pathname)) return ['Workspace', 'Candidate Pipeline', 'Detail']
  if (pathname.startsWith('/selection/ai-screening/job/')) return ['Selection', 'AI Screening', 'Position']
  if (pathname.startsWith('/selection/ai-screening/candidate/')) return ['Selection', 'AI Screening', 'Candidate']
  if (pathname === '/sourcing/job-management/new') return ['Sourcing', 'Job Management', 'New Job']
  if (/^\/sourcing\/job-management\/\d+\/edit$/.test(pathname)) return ['Sourcing', 'Job Management', 'Edit Job']
  if (/^\/sourcing\/job-management\/\d+$/.test(pathname)) return ['Sourcing', 'Job Management', 'Detail']
  return ['Workspace', 'Dashboard']
}

export default function DashboardLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { apps, error: appsError } = useApps();

  // The URL decides the app; shared pages (Settings, Profile) stay in the
  // app the user came from.
  const pathApp = appCodeForPath(location.pathname);
  const activeApp = pathApp ?? getLastApp() ?? SMART_RECRUITMENT;
  useEffect(() => {
    if (pathApp) setLastApp(pathApp);
  }, [pathApp]);

  const [dynCrumb, setDynCrumb] = useState(null);
  const setBreadcrumb = useCallback((path, label) => {
    setDynCrumb((prev) => {
      if (label) return { path, label }
      return prev && prev.path === path ? null : prev
    })
  }, [])
  const breadcrumbCtx = useMemo(() => ({ set: setBreadcrumb }), [setBreadcrumb])

  let breadcrumbs = resolveBreadcrumbs(location.pathname)
  if (dynCrumb && dynCrumb.path === location.pathname && breadcrumbs.length > 0) {
    breadcrumbs = [...breadcrumbs.slice(0, -1), dynCrumb.label]
  }

  // Wait for app access before rendering anything that calls an app's API.
  if (apps === null) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center text-sm text-muted-foreground">
        {appsError || 'Loading…'}
      </div>
    );
  }
  if (pathApp && !isAppAccessible(apps, pathApp)) {
    return <Navigate to="/apps" replace />;
  }

  const isRecruitment = activeApp === SMART_RECRUITMENT;

  return (
    <CompanyProvider>
      <SidebarProvider>
        <AppSidebar apps={apps} activeApp={activeApp} />

        <SidebarInset>
          <header
            className="flex h-12 items-center gap-3 border-b border-border/70 px-4 sticky top-0 z-20 backdrop-blur-md bg-card/90 print:hidden"
            style={{ '--app-header-h': 'calc(3rem + 1px)' }}
          >
            <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-foreground transition-colors" />
            <Separator orientation="vertical" className="h-4 opacity-50" />

            {/* Breadcrumb */}
            <nav className="flex items-center gap-1 text-xs" aria-label="Breadcrumb">
              {breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <ChevronRight className="h-3 w-3 text-muted-foreground/40 flex-shrink-0" />}
                  <span className={
                    i === breadcrumbs.length - 1
                      ? 'font-semibold text-foreground tracking-tight'
                      : 'text-muted-foreground hover:text-foreground transition-colors cursor-pointer'
                  }>
                    {crumb}
                  </span>
                </span>
              ))}
            </nav>

            <div className="flex-1" />


            {isRecruitment && <GlobalSearch />}

            {/* Notification bell */}
            <button className="relative h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted/60 transition-colors">
              <Bell className="h-4 w-4 text-muted-foreground" />
              {/* Unread dot */}
              <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-red-500" />
            </button>
          </header>

          {/* ── Pipeline bar — appears on every page ── */}
          {isRecruitment && (
            <div className="print:hidden">
              <PipelineBar />
            </div>
          )}

          {/* ── Main content ── */}
          <main className="p-5 min-h-[calc(100vh-6.5rem)] print:p-0 print:min-h-0">
            <Toaster />
            <BreadcrumbContext.Provider value={breadcrumbCtx}>
              <Outlet />
            </BreadcrumbContext.Provider>
          </main>

        </SidebarInset>
      </SidebarProvider>
    </CompanyProvider>
  )
}