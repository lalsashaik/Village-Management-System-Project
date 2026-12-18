import { Navigate, Route, Routes } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';
import { PanchayatPortalLayout } from '../components/layout/PanchayatPortalLayout';
import { HomePage } from '../pages/public/HomePage';
import { ExplorePage } from '../pages/public/ExplorePage';
import { LocationDetailPage } from '../pages/public/LocationDetailPage';
import { PanchayatPortalPage } from '../pages/public/PanchayatPortalPage';
import { CitizenServicesPage } from '../pages/public/CitizenServicesPage';
import { GovernmentSchemesPage } from '../pages/public/GovernmentSchemesPage';
import { PublicGrievancePage } from '../pages/public/PublicGrievancePage';
import { AnnouncementsPage } from '../pages/public/AnnouncementsPage';
import { AnnouncementDetailPage } from '../pages/public/AnnouncementDetailPage';
import { NewsEventsPage } from '../pages/public/NewsEventsPage';
import { NewsEventDetailPage } from '../pages/public/NewsEventDetailPage';
import { AdministrationPublicPage } from '../pages/public/AdministrationPublicPage';
import { StaffProfilesPage } from '../pages/public/StaffProfilesPage';
import { AboutPage } from '../pages/public/AboutPage';
import { DepartmentsPage } from '../pages/public/DepartmentsPage';
import { NotificationsPage } from '../pages/public/NotificationsPage';
import { ContactPage } from '../pages/public/ContactPage';
import { NotFoundPage } from '../pages/public/NotFoundPage';
import { EmployeeLoginPage } from '../pages/employee/EmployeeLoginPage';
import { EmployeeDrivePage } from '../pages/employee/EmployeeDrivePage';

/**
 * Application routing configuration.
 *
 * Active Public Routes (Milestones 01–05):
 * - /                                                                  -> Redirects to /public
 * - /public                                                            -> Public Portal Homepage
 * - /public/home                                                       -> Public Portal Homepage
 * - /public/explore                                                    -> Select Your Village Gateway
 * - /public/portal/:districtId/:mandalId/:panchayatId                  -> Panchayat Public Homepage
 * - /public/portal/:districtId/:mandalId/:panchayatId/services         -> Citizen Services (Panchayat Context)
 * - /public/portal/:districtId/:mandalId/:panchayatId/schemes          -> Government Schemes (Panchayat Context)
 * - /public/portal/:districtId/:mandalId/:panchayatId/grievances       -> Public Grievances (Panchayat Context)
 * - /public/services                                                   -> Citizen Services
 * - /public/schemes                                                    -> Government Schemes
 * - /public/grievances                                                 -> Public Grievances
 * - /public/location/:districtId/:mandalId/:panchayatId                -> Location Summary Landing Page
 * - /public/about                                                      -> About Us
 * - /public/departments                                                -> Government Departments Directory
 * - /public/notifications                                              -> Notifications & Tenders
 * - /public/contact                                                    -> Contact Us
 * - *                                                                  -> NotFoundPage
 *
 * Employee Portal Routes (Milestone 07 – Google Drive File Management):
 * - /employee                                                          -> Redirects to /employee/drive
 * - /employee/login                                                    -> Firebase Employee Sign In
 * - /employee/drive                                                    -> Google Drive File Manager
 */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/public" replace />} />

      {/* Employee Portal & Role-Based Control Workspace */}
      <Route path="/employee" element={<Navigate to="/employee/dashboard" replace />} />
      <Route path="/employee/login" element={<EmployeeLoginPage />} />
      <Route path="/employee/dashboard" element={<EmployeeDrivePage initialTab="dashboard" />} />
      <Route path="/employee/drive" element={<EmployeeDrivePage initialTab="files" />} />

      {/* Initial Focused Animated Gateway Page */}
      <Route path="/public" element={<HomePage />} />
      <Route path="/public/home" element={<HomePage />} />

      {/* Dedicated Panchayat Public Portal Nested Routes (Persistent Header & Footer) */}
      <Route
        path="/public/portal/:districtId/:mandalId/:panchayatId"
        element={<PanchayatPortalLayout />}
      >
        <Route index element={<PanchayatPortalPage />} />
        <Route path="services" element={<CitizenServicesPage />} />
        <Route path="certificates" element={<CitizenServicesPage />} />
        <Route path="schemes" element={<GovernmentSchemesPage />} />
        <Route path="grievances" element={<PublicGrievancePage />} />
        <Route path="announcements" element={<AnnouncementsPage />} />
        <Route path="announcements/:recordId" element={<AnnouncementDetailPage />} />
        <Route path="news-events" element={<NewsEventsPage />} />
        <Route path="news-events/:recordId" element={<NewsEventDetailPage />} />
        <Route path="administration" element={<AdministrationPublicPage />} />
        <Route path="staff" element={<StaffProfilesPage />} />
      </Route>

      <Route element={<MainLayout />}>
        <Route path="/public/explore" element={<ExplorePage />} />
        <Route path="/public/services" element={<CitizenServicesPage />} />
        <Route path="/public/certificates" element={<CitizenServicesPage />} />
        <Route path="/public/schemes" element={<GovernmentSchemesPage />} />
        <Route path="/public/grievances" element={<PublicGrievancePage />} />
        <Route path="/public/announcements" element={<AnnouncementsPage />} />
        <Route path="/public/announcements/:recordId" element={<AnnouncementDetailPage />} />
        <Route path="/public/news-events" element={<NewsEventsPage />} />
        <Route path="/public/news-events/:recordId" element={<NewsEventDetailPage />} />
        <Route path="/public/administration" element={<AdministrationPublicPage />} />
        <Route path="/public/staff" element={<StaffProfilesPage />} />
        <Route
          path="/public/location/:districtId/:mandalId/:panchayatId"
          element={<LocationDetailPage />}
        />
        <Route path="/public/about" element={<AboutPage />} />
        <Route path="/public/departments" element={<DepartmentsPage />} />
        <Route path="/public/notifications" element={<NotificationsPage />} />
        <Route path="/public/contact" element={<ContactPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
