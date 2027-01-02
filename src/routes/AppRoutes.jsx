import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';
import { PanchayatPortalLayout } from '../components/layout/PanchayatPortalLayout';
import { HomePage } from '../pages/public/HomePage';
import { PanchayatPortalPage } from '../pages/public/PanchayatPortalPage';
import { CitizenServicesPage } from '../pages/public/CitizenServicesPage';
import { GovernmentSchemesPage } from '../pages/public/GovernmentSchemesPage';
import { AnnouncementsPage } from '../pages/public/AnnouncementsPage';
import { AnnouncementDetailPage } from '../pages/public/AnnouncementDetailPage';
import { AdministrationPublicPage } from '../pages/public/AdministrationPublicPage';
import { StaffProfilesPage } from '../pages/public/StaffProfilesPage';
import { FacilitiesPage } from '../pages/public/FacilitiesPage';
import { GalleryPage } from '../pages/public/GalleryPage';
import { DownloadsPage } from '../pages/public/DownloadsPage';
import { AboutPanchayatPage } from '../pages/public/AboutPanchayatPage';
import { WebTeamPage } from '../pages/public/WebTeamPage';
import { AboutPage } from '../pages/public/AboutPage';
import { NotFoundPage } from '../pages/public/NotFoundPage';
import { EmployeeLoginPage } from '../pages/employee/EmployeeLoginPage';
import { EmployeeDrivePage } from '../pages/employee/EmployeeDrivePage';
import { readSavedLocation } from '../hooks/useLocationSelection';

function SavedVillageRedirect({ suffix = '' }) {
  const saved = readSavedLocation();
  if (!saved?.districtId || !saved?.mandalId || !saved?.panchayatId) {
    return <Navigate to="/public" replace />;
  }
  const base = `/public/${encodeURIComponent(saved.districtId)}/${encodeURIComponent(
    saved.mandalId
  )}/${encodeURIComponent(saved.panchayatId)}`;
  return <Navigate to={`${base}${suffix}`} replace />;
}

/**
 * Redirects legacy `/public/portal/:districtId/:mandalId/:panchayatId/*` links cleanly
 * to `/public/:districtId/:mandalId/:panchayatId/*`.
 */
function LegacyPublicPortalRedirect() {
  const { districtId, mandalId, panchayatId, '*': splat } = useParams();
  const base = `/public/${encodeURIComponent(districtId || '')}/${encodeURIComponent(
    mandalId || ''
  )}/${encodeURIComponent(panchayatId || '')}`;
  return <Navigate to={splat ? `${base}/${splat}` : base} replace />;
}

/**
 * Application routing configuration.
 *
 * Public Routes:
 * - /                                                     -> Redirects to /public
 * - /public                                               -> Public Gateway (District -> Mandal -> Village)
 * - /public/:districtId/:mandalId/:panchayatId            -> Panchayat Public Homepage
 * - /public/:districtId/:mandalId/:panchayatId/...        -> Panchayat Subpages (services, schemes, downloads, announcements, administration, staff, facilities, about-panchayat, about-portal, web-team)
 *
 * Employee Portal Routes (/portal/*):
 * - /portal                                               -> Redirects to /portal/dashboard
 * - /portal/login                                         -> Employee Sign In
 * - /portal/dashboard                                     -> Role Dashboard
 * - /portal/homepage-management                           -> Web Management & Editable About Panchayat
 * - /portal/certificates                                  -> Certificate Management
 * - /portal/verifications                                 -> Verifications & Approvals Queue
 * - /portal/location-mapping                              -> Location & Mapping
 * - /portal/announcements-news                            -> Announcements & News
 * - /portal/events                                        -> Events
 * - /portal/administration-management                     -> Administration Management
 * - /portal/facilities                                    -> Facilities Management
 * - /portal/citizen-village-data                          -> Citizen & Village Data
 * - /portal/employees-transfers                           -> Employees & Transfers
 * - /portal/reports-export                                -> Reports & Export
 * - /portal/notifications                                 -> Portal Notifications
 * - /portal/data-storage                                  -> Data Storage & Drive Files
 * - /portal/profile-settings                              -> Profile Settings
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/public" replace />} />

      {/* Employee Portal Dedicated Routes (/portal/*) */}
      <Route path="/portal" element={<Navigate to="/portal/dashboard" replace />} />
      <Route path="/portal/login" element={<EmployeeLoginPage />} />
      <Route path="/portal/dashboard" element={<EmployeeDrivePage initialTab="dashboard" />} />
      <Route path="/portal/homepage-management" element={<EmployeeDrivePage initialTab="web_management" />} />
      <Route path="/portal/site-appearance" element={<EmployeeDrivePage initialTab="site_appearance" />} />
      <Route path="/portal/popup-banner" element={<EmployeeDrivePage initialTab="popup_notice" />} />
      <Route path="/portal/web-management" element={<Navigate to="/portal/homepage-management" replace />} />
      <Route path="/portal/services" element={<EmployeeDrivePage initialTab="certificates" />} />
      <Route path="/portal/certificates" element={<EmployeeDrivePage initialTab="certificates" />} />
      <Route path="/portal/verifications" element={<EmployeeDrivePage initialTab="verification" />} />
      <Route path="/portal/location-mapping" element={<EmployeeDrivePage initialTab="mapping" />} />
      <Route path="/portal/announcements-news" element={<EmployeeDrivePage initialTab="announcements_news" />} />
      <Route path="/portal/events" element={<EmployeeDrivePage initialTab="events" />} />
      <Route path="/portal/administration-management" element={<EmployeeDrivePage initialTab="admin" />} />
      <Route path="/portal/staff-profiles" element={<EmployeeDrivePage initialTab="staff_profiles" />} />
      <Route path="/portal/facilities" element={<EmployeeDrivePage initialTab="facilities" />} />
      <Route path="/portal/citizen-village-data" element={<EmployeeDrivePage initialTab="modules" />} />
      <Route path="/portal/employees-transfers" element={<EmployeeDrivePage initialTab="employees" />} />
      <Route path="/portal/reports-export" element={<EmployeeDrivePage initialTab="reports" />} />
      <Route path="/portal/notifications" element={<EmployeeDrivePage initialTab="notifications" />} />
      <Route path="/portal/data-storage" element={<EmployeeDrivePage initialTab="files" />} />
      <Route path="/portal/profile-settings" element={<EmployeeDrivePage initialTab="profile" />} />

      {/* Legacy `/employee/*` redirects */}
      <Route path="/employee/login" element={<Navigate to="/portal/login" replace />} />
      <Route path="/employee/drive" element={<Navigate to="/portal/data-storage" replace />} />
      <Route path="/employee/*" element={<Navigate to="/portal/dashboard" replace />} />
      <Route path="/employee" element={<Navigate to="/portal/dashboard" replace />} />

      {/* Initial Focused Animated Gateway Page */}
      <Route path="/public" element={<HomePage />} />
      <Route path="/public/home" element={<Navigate to="/public" replace />} />
      <Route path="/public/explore" element={<Navigate to="/public" replace />} />

      {/* Legacy `/public/portal/*` redirect to clean `/public/:districtId/:mandalId/:panchayatId/*` */}
      <Route
        path="/public/portal/:districtId/:mandalId/:panchayatId/*"
        element={<LegacyPublicPortalRedirect />}
      />

      {/* Standalone Public Routes */}
      <Route element={<MainLayout />}>
        <Route path="/public/services" element={<SavedVillageRedirect suffix="/services" />} />
        <Route path="/public/schemes" element={<SavedVillageRedirect suffix="/schemes" />} />
        <Route path="/public/downloads" element={<SavedVillageRedirect suffix="/downloads" />} />
        <Route path="/public/departments" element={<SavedVillageRedirect suffix="/services?tab=departments" />} />
        <Route path="/public/announcements" element={<AnnouncementsPage />} />
        <Route path="/public/announcements/:recordId" element={<AnnouncementDetailPage />} />
        <Route path="/public/news-events/*" element={<Navigate to="/public/announcements" replace />} />
        <Route path="/public/about" element={<AboutPage />} />
        <Route path="/public/web-team" element={<WebTeamPage />} />
        <Route path="/public/notifications" element={<Navigate to="/public/announcements" replace />} />
      </Route>

      {/* Dedicated Panchayat Public Portal Nested Routes (Persistent Header & Footer) */}
      <Route
        path="/public/:districtId/:mandalId/:panchayatId"
        element={<PanchayatPortalLayout />}
      >
        <Route index element={<PanchayatPortalPage />} />
        <Route path="services" element={<CitizenServicesPage />} />
        <Route path="certificates" element={<CitizenServicesPage />} />
        <Route path="schemes" element={<GovernmentSchemesPage />} />
        <Route path="downloads" element={<DownloadsPage />} />
        <Route path="grievances" element={<Navigate to="../services?tab=complaint" replace />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="announcements/:recordId" element={<AnnouncementDetailPage />} />
        <Route path="news-events/*" element={<Navigate to="../announcements" replace />} />
        <Route path="administration" element={<AdministrationPublicPage />} />
        <Route path="staff" element={<StaffProfilesPage />} />
        <Route path="facilities" element={<FacilitiesPage />} />
        <Route path="education" element={<Navigate to="../facilities" replace />} />
        <Route path="gallery" element={<GalleryPage />} />
        <Route path="about-panchayat" element={<AboutPanchayatPage />} />
        <Route path="about-portal" element={<AboutPage />} />
        <Route path="web-team" element={<WebTeamPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<MainLayout />}>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
