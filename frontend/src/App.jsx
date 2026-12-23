import { Routes, Route, Navigate } from "react-router-dom"
import LoginPage from "./pages/Login"
import RegisterPage from "./pages/Register"
import CareersListPage from "./pages/CareersListPage"
import CareerJobPage from "./pages/CareerJobPage"
import DashboardPage from "./pages/Dashboard"
import DashboardLayout from "./components/layout/Dashboard-Layout"
import ProfilePage from "./pages/Profile"
import JobManagementPage from "./features/job/pages/JobManagementPage"
import JobEditPage from "./features/job/pages/JobEditPage"
import JobDetailPage from "./features/job/pages/JobDetailPage"
import SourceManagementPage from "./pages/SourceManagement"
import TalentPoolPage from "./pages/TalentPool"
import SourceCandidatePage from "./pages/SourceCandidate"
import ComingSoonPage from "./pages/ComingSoon"
import PsychAssesmentPage from "./pages/PsychAssessment"
import ReportCandidatePage from "./pages/ReportCandidate"
import ReportCandidateDetailPage from "./pages/ReportCandidateDetail"
import CandidateDetailPage from "./pages/CandidateDetail"
import AssessmentPlacementPage from "./pages/portal/AssessmentPlacement"
import QAFollowUpPage from "./pages/portal/QAFollowUp"
import AIScreeningPage from "./pages/AIScreening"
import AIScreeningWorkboard from "./pages/AIScreeningWorkboard"
import AIScreeningCandidatePage from "./pages/AIScreeningCandidate"
import CandidatePipelinePage from "./pages/CandidatePipeline"
import CandidatePipelineDetailPage from "./pages/CandidatePipelineDetail"
import CandidateProfile from "./pages/CandidateProfile"
import InterviewWorkboard from "./pages/InterviewWorkboard"
import InterviewJobPage from "./components/interview/Interview-Job"
import InterviewCandidatePage from "./components/interview/Interview-Candidate"
import InterviewCalibration from "./pages/InterviewCalibration"
import BackgroundCheckPage from "./pages/BackgroundCheck"
import BackgroundCheckCandidatePage from "./components/background-check/BackgroundCheck-Candidate"
import BackgroundCheckJobPage from "./components/background-check/BackgroundCheck-Job"
import BackgroundCheckCalibration from "./pages/BackgroundCheckCalibration"
import BackgroundCheckConsentPage from "./pages/portal/BgConsent"
import OfferWorkboard from "./pages/OfferWorkboard"
import OfferJobPage from "./components/offer-contract/Offer-Job";
import OfferCandidatePage from "./components/offer-contract/Offer-Candidate";
import OfferSendPage from "./pages/portal/OfferSend"
import ContractSendPage from "./pages/portal/ContractSend"
import OfferApprovalPage from "./pages/portal/OfferApproval"
import OnboardingContent from "./components/onboarding/Onboarding-content"

//PUNYA BAYU MASIH DUMMY
import SettingsPage from "./pages/Settings"
import UserGuidePage from "./pages/UserGuide"
import OnboardingPage from "./pages/Onboarding"
import OnboardingWorkboard from "./pages/OnboardingWorkboard"
import ReportsPage from "./pages/Reports"
import OnboardingLmsPreview from "./pages/OnboardingLmsPreview";

import { EndToEndTourProvider } from '@/components/tours/EndToEndTour';
import { Toaster } from '@/components/ui/sonner';
import MedicalAssessmentPage from "./pages/MedicalAssessment"
import InterviewPacksPage from "./pages/InterviewPacksPage"
import InterviewPackPortal from "./pages/portal/InterviewPackPortal"

import AdminDashboardLayout from "./components/layout/Admin-Dashboard-Layout"
import AdminDashboard from "./pages/AdminDashboard"
import AdminCompanies from "./pages/AdminCompanies"
import AdminRoles from "./pages/AdminRoles"
import AdminCompanyDetail from "./pages/AdminCompanyDetail"
import AdminChangelog from "./pages/AdminChangelog"
import { RequireSuperAdmin } from "./components/auth/RequireSuperAdmin"
import AppPickerPage from "./pages/AppPicker"
import AppComingSoonPage from "./pages/AppComingSoon"
import PeopleBerandaPage from "./pages/PeopleBeranda"
import PeopleKaryawanPage from "./pages/PeopleKaryawan"
import PeopleKaryawanDetailPage from "./pages/PeopleKaryawanDetail"
import PeopleDemografiPage from "./pages/PeopleDemografi"
import PeopleSettingPage from "./pages/PeopleSetting"
import PeopleNotificationPage from "./pages/PeopleNotification"
import PeopleImportPage from "./pages/PeopleImport"
import PeopleScanPage from "./pages/PeopleScan"
import AttendanceHomePage from "./pages/AttendanceHome"
import AttendanceDashboardPage from "./pages/AttendanceDashboard"
import AttendanceRekapPage from "./pages/AttendanceRekap"
import AttendanceRekapDetailPage from "./pages/AttendanceRekapDetail"
import AttendanceSettingPage from "./pages/AttendanceSetting"
import AttendanceEventPage from "./pages/AttendanceEvent"
import AttendanceImportPage from "./pages/AttendanceImport"
import AttendanceLeavePage from "./pages/AttendanceLeave"
import LeavePortalPage from "./pages/portal/LeavePortal"
import AskHrPage from './pages/AskHr';


function App() {
  return (
    <>
    <EndToEndTourProvider>
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/careers/:slug" element={<CareersListPage />} />
        <Route path="/careers/:slug/jobs/:jobId" element={<CareerJobPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/apps" element={<AppPickerPage />} />

        {/* Public candidate-facing portal */}
        <Route path="/assessment-placement/:hash" element={<AssessmentPlacementPage />} />
        <Route path="/qa/:token" element={<QAFollowUpPage />} />
        <Route path="/bg/consent/:token" element={<BackgroundCheckConsentPage />} />
        <Route path="/offer/send/:token" element={<OfferSendPage />} />
        <Route path="/contract/send/:token" element={<ContractSendPage />} />
        <Route path="/offer/approve-view/:token" element={<OfferApprovalPage />} />
        <Route path="/interview/:token" element={<InterviewPackPortal />} />
        <Route path="/selection/onboarding/curriculum-maker" element={<OnboardingContent />} />
        <Route path="/selection/onboarding/curriculum" element={<OnboardingLmsPreview />} />
        <Route path="/leave/:token" element={<LeavePortalPage />} />

        {/* All authenticated routes share DashboardLayout */}
        <Route element={<DashboardLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/candidate-pipeline" element={<CandidatePipelinePage />} />
        <Route path="/candidate-pipeline/:id" element={<CandidatePipelineDetailPage />} />
        <Route path="/candidate-detail/:id" element={<CandidateProfile />} />

        <Route path="/sourcing/job-management" element={<JobManagementPage />} />
        <Route path="/sourcing/job-management/new" element={<JobEditPage />} />
        <Route path="/sourcing/job-management/:id/edit" element={<JobEditPage />} />
        <Route path="/sourcing/job-management/:id" element={<JobDetailPage />} />
        <Route path="/sourcing/source-management" element={<SourceManagementPage />} />
        <Route path="/sourcing/talent-pool" element={<TalentPoolPage />} />
        <Route path="/sourcing/source-candidate" element={<SourceCandidatePage />} />

        {/* Backward-compat: old `AI Matching` menu name still navigates here */}
        <Route path="/selection/ai-matching" element={<Navigate to="/selection/ai-screening" replace />} />
        <Route path="/ai-matching" element={<Navigate to="/selection/ai-screening" replace />} />

        <Route path="/selection/ai-screening" element={<AIScreeningWorkboard />} />
        <Route path="/selection/ai-screening/job/:jobId" element={<AIScreeningPage />} />
        <Route path="/selection/ai-screening/candidate/:candidateId" element={<AIScreeningCandidatePage />} />

        <Route path="/selection/psych-assessment" element={<PsychAssesmentPage />} />
        <Route path="/selection/psych-assessment/:jobId/:participantId" element={<CandidateDetailPage />} />
        <Route path="/selection/medical-assessment" element={<MedicalAssessmentPage />} />

        <Route path="/selection/interview" element={<InterviewWorkboard />} />
        <Route path="/selection/interview/job/:jobId" element={<InterviewJobPage/>} />
        <Route path="/selection/interview/candidate/:candidateId" element={<InterviewCandidatePage />} />
        <Route path="/selection/interview/calibration/:jobId" element={<InterviewCalibration />} />
        <Route path="/selection/interview-pack" element={<InterviewPacksPage />} />

        
        <Route path="/selection/background-check" element={<BackgroundCheckPage />} />
        <Route path="/selection/background-check/job/:jobId" element={<BackgroundCheckJobPage />} />
        <Route path="/selection/background-check/candidate/:bgId" element={<BackgroundCheckCandidatePage />} />
        <Route path="/selection/background-check/calibration/:jobId" element={<BackgroundCheckCalibration />} />

        <Route path="/selection/offer-contract" element={<OfferWorkboard />} />
        <Route path="/selection/offer-contract/job/:jobId" element={<OfferJobPage />} />
        <Route path="/selection/offer-contract/candidate/:offerId" element={<OfferCandidatePage />} />

        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/user-guide" element={<UserGuidePage />} />
        <Route path="/profile" element={<ProfilePage />} />

        <Route path="/selection/report" element={<ReportsPage />} />
        <Route path="/report-candidate" element={<ReportCandidatePage />} />
        <Route path="/report-candidate/:candidateId" element={<ReportCandidateDetailPage />} />

        
        <Route path="/selection/onboarding" element={<OnboardingWorkboard />} />
        <Route path="/selection/onboarding/:onboardingId" element={<OnboardingPage />} />

        {/* People Hub — Beranda, Karyawan, Dashboard. Other /people/* paths fall to the catch-all. */}
        <Route path="/people" element={<Navigate to="/people/beranda" replace />} />
        <Route path="/people/beranda" element={<PeopleBerandaPage />} />
        <Route path="/people/karyawan" element={<PeopleKaryawanPage />} />
        <Route path="/people/karyawan/:id" element={<PeopleKaryawanDetailPage />} />
        <Route path="/people/dashboard" element={<PeopleDemografiPage />} />
        <Route path="/people/pengaturan" element={<PeopleSettingPage />} />
        <Route path="/people/pengingat" element={<PeopleNotificationPage />} />
        <Route path="/people/impor" element={<PeopleImportPage />} />
        <Route path="/people/scan" element={<PeopleScanPage />} />

        {/* Attendance Intelligence is granted but not built yet */}
        <Route path="/attendance" element={<Navigate to="/attendance/beranda" replace />} />
        <Route path="/attendance/beranda" element={<AttendanceHomePage />} />
        <Route path="/attendance/dashboard" element={<AttendanceDashboardPage />} />
        <Route path="/attendance/rekap" element={<AttendanceRekapPage />} />
        <Route path="/attendance/rekap/:nik" element={<AttendanceRekapDetailPage />} />
        <Route path="/attendance/pengaturan" element={<AttendanceSettingPage />} />
        <Route path="/attendance/absen" element={<AttendanceEventPage />} />
        <Route path="/attendance/impor" element={<AttendanceImportPage />} />
        <Route path="/attendance/cuti" element={<AttendanceLeavePage />} />
        <Route path="/attendance/*" element={<AppComingSoonPage code="attendance-intelligence" />} />

        <Route path="/ask-hr/*" element={<AskHrPage />} />

        {/* Catch-all: any unregistered path shows Coming Soon */}
        <Route path="*" element={<ComingSoonPage />} />
        </Route>
        {/* Superadmin routes — separate layout, no PipelineBar */}
        <Route element={<RequireSuperAdmin><AdminDashboardLayout /></RequireSuperAdmin>}>
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/admin/companies" element={<AdminCompanies />} />
          <Route path="/admin/companies/:id" element={<AdminCompanyDetail />} />
          <Route path="/admin/roles" element={<AdminRoles />} />
          <Route path="/admin/changelog" element={<AdminChangelog />} />
        </Route>
      </Routes>

      </EndToEndTourProvider>
      <Toaster />
    </>
  )
}

export default App