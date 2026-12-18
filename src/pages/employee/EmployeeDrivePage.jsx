import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { ScrollToTopButton } from '../../components/common/ScrollToTopButton';
import { useEmployeeAuth } from '../../context/EmployeeAuthContext';
import {
  deleteDriveFile,
  fetchDriveFiles,
  fetchDriveStatus,
  startGoogleDriveOAuth,
  transitionDriveFileWorkflow,
} from '../../services/driveApiService';
import { fetchRoleDashboardSummary } from '../../services/portalApiService';
import { EmployeeHeader } from '../../components/employee/EmployeeHeader';
import { EmployeeSidebar } from '../../components/employee/EmployeeSidebar';
import { DriveConnectionBanner } from '../../components/employee/DriveConnectionBanner';
import { DriveUploadPanel } from '../../components/employee/DriveUploadPanel';
import { DriveFileList } from '../../components/employee/DriveFileList';
import { DriveFileDetailModal } from '../../components/employee/DriveFileDetailModal';
import { DriveReplaceModal } from '../../components/employee/DriveReplaceModal';
import { EditorialManagementPanel } from '../../components/employee/EditorialManagementPanel';
import { EmployeeTransferPanel } from '../../components/employee/EmployeeTransferPanel';
import { AdministrationPanel } from '../../components/employee/AdministrationPanel';
import { RoleDashboardView } from '../../components/employee/RoleDashboardView';
import { VerificationQueuePanel } from '../../components/employee/VerificationQueuePanel';
import { CertificateManagementPanel } from '../../components/employee/CertificateManagementPanel';
import { LocationMappingPanel } from '../../components/employee/LocationMappingPanel';
import { CentralModulesPanel } from '../../components/employee/CentralModulesPanel';
import { PortalNotificationsPanel } from '../../components/employee/PortalNotificationsPanel';
import { ReportsExportPanel } from '../../components/employee/ReportsExportPanel';
import { EmployeeProfileSettings } from '../../components/employee/EmployeeProfileSettings';
import { WebManagementPanel } from '../../components/employee/WebManagementPanel';
import {
  SectionSubMenuHub,
  SubMenuBackBar,
} from '../../components/employee/SectionSubMenuHub';
import { getSectionHubConfig } from '../../components/employee/employeeHubConfig';

export function EmployeeDrivePage({ initialTab = 'dashboard' }) {
  const { authUser, employee, loading: authLoading, profileError, signOut, reloadProfile } =
    useEmployeeAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const mainScrollRef = useRef(null);

  const [activeTab, setActiveTab] = useState(initialTab);
  const [activeSubCard, setActiveSubCard] = useState(null);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return window.localStorage.getItem('vms_emp_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [notificationCount, setNotificationCount] = useState(0);
  const [driveStatus, setDriveStatus] = useState(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [oauthMessage, setOauthMessage] = useState(null);

  const [files, setFiles] = useState([]);
  const [filesLoading, setFilesLoading] = useState(true);
  const [filters, setFilters] = useState({ search: '', category: 'All', status: 'All' });
  const [busyFileId, setBusyFileId] = useState(null);

  const [detailFile, setDetailFile] = useState(null);
  const [replaceFile, setReplaceFile] = useState(null);
  const [actionAlert, setActionAlert] = useState(null);

  const handleToggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('vms_emp_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  };

  // Redirect unauthenticated users cleanly to Employee Login
  useEffect(() => {
    if (!authLoading && (!authUser || !employee?.roleDef)) {
      navigate('/employee/login', { replace: true });
    }
  }, [authLoading, authUser, employee, navigate]);

  // Keep activeTab synchronized with route `initialTab` and enforce allowedModules
  useEffect(() => {
    setActiveTab(initialTab);
    setActiveSubCard(null);
  }, [initialTab]);

  useEffect(() => {
    const allowed = employee?.roleDef?.allowedModules;
    if (Array.isArray(allowed) && allowed.length > 0 && !allowed.includes(activeTab)) {
      setActiveTab('dashboard');
      setActiveSubCard(null);
    }
  }, [employee?.roleDef?.allowedModules, activeTab]);

  const handleSelectSidebarTab = (tabId) => {
    if (tabId === 'announcements') {
      setActiveTab('announcements_news');
      setActiveSubCard({
        key: 'ann_manage',
        title: 'Manage Announcements',
        props: { moduleType: 'announcements', initialOpenCreate: false },
      });
      return;
    }
    if (tabId === 'news') {
      setActiveTab('announcements_news');
      setActiveSubCard({
        key: 'news_manage',
        title: 'Manage News Articles',
        props: { moduleType: 'news', initialOpenCreate: false },
      });
      return;
    }
    setActiveTab(tabId);
    setActiveSubCard(null);
  };

  useEffect(() => {
    if (!employee?.roleDef) return;
    fetchRoleDashboardSummary()
      .then((res) => setNotificationCount((res?.notifications || []).length))
      .catch(() => null);
  }, [employee?.roleDef, activeTab]);

  // Surface OAuth callback status message from URL params
  useEffect(() => {
    const oauthResult = searchParams.get('oauth');
    if (!oauthResult) return;

    if (oauthResult === 'connected') {
      const account = searchParams.get('account');
      setOauthMessage({
        type: 'success',
        text: `Google Drive connected successfully${account ? ` (${account})` : ''}.`,
      });
    } else if (oauthResult === 'error') {
      setOauthMessage({
        type: 'error',
        text: searchParams.get('reason') || 'Google Drive OAuth authorization failed.',
      });
    }

    const next = new URLSearchParams(searchParams);
    next.delete('oauth');
    next.delete('account');
    next.delete('reason');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const loadDriveStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const s = await fetchDriveStatus();
      setDriveStatus(s);
    } catch (err) {
      setDriveStatus({ connected: false, error: err.message });
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadFiles = useCallback(async () => {
    setFilesLoading(true);
    try {
      const list = await fetchDriveFiles(filters);
      setFiles(list);
    } catch (err) {
      setActionAlert({ type: 'error', text: err.message });
    } finally {
      setFilesLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    if (employee?.roleDef) {
      loadDriveStatus();
    }
  }, [employee?.roleDef, loadDriveStatus]);

  useEffect(() => {
    if (employee?.roleDef) {
      loadFiles();
    }
  }, [employee?.roleDef, loadFiles]);

  const handleConnectOAuth = async () => {
    setConnectingOAuth(true);
    setOauthMessage(null);
    try {
      const { authUrl } = await startGoogleDriveOAuth();
      if (authUrl) {
        window.location.href = authUrl;
      }
    } catch (err) {
      setOauthMessage({ type: 'error', text: err.message });
      setConnectingOAuth(false);
    }
  };

  const handleWorkflowAction = async (fileId, action, visibility = 'public') => {
    let remarks = '';
    if (action === 'reject') {
      remarks = window.prompt('Enter reason for rejecting this file:', 'Needs clearer image / document') || '';
    }
    setBusyFileId(fileId);
    setActionAlert(null);
    try {
      const updated = await transitionDriveFileWorkflow({ fileId, action, visibility, remarks });
      setFiles((prev) => prev.map((f) => (f.fileId === fileId ? updated : f)));
      setActionAlert({
        type: 'success',
        text: `Updated "${updated.fileName}" to status: ${updated.status}.`,
      });
    } catch (err) {
      setActionAlert({ type: 'error', text: err.message });
    } finally {
      setBusyFileId(null);
    }
  };

  const handleDeleteFile = async (fileId) => {
    setBusyFileId(fileId);
    setActionAlert(null);
    try {
      await deleteDriveFile(fileId);
      setFiles((prev) => prev.filter((f) => f.fileId !== fileId));
      setActionAlert({
        type: 'success',
        text: 'File permanently deleted from Google Drive, Firebase RTDB, and Public Portal sync.',
      });
    } catch (err) {
      setActionAlert({ type: 'error', text: err.message });
    } finally {
      setBusyFileId(null);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/employee/login', { replace: true });
  };

  if (authLoading || !authUser || !employee?.roleDef) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white px-6 py-5 text-sm font-medium text-[#475569] shadow-2xs">
          {profileError || 'Loading Employee Portal session...'}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F8FAFC]">
      <EmployeeHeader
        employee={employee}
        onSignOut={handleSignOut}
        onToggleSidebar={() => setSidebarMobileOpen((v) => !v)}
        onNavigateProfile={() => handleSelectSidebarTab('profile')}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <EmployeeSidebar
          employee={employee}
          activeTab={activeTab}
          onSelectTab={handleSelectSidebarTab}
          notificationCount={notificationCount}
          collapsed={sidebarCollapsed}
          onToggleCollapse={handleToggleSidebarCollapsed}
          mobileOpen={sidebarMobileOpen}
          onCloseMobile={() => setSidebarMobileOpen(false)}
        />

        <main ref={mainScrollRef} className="min-w-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-7xl space-y-6">
            {actionAlert && (
              <div
                className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
                  actionAlert.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                    : 'border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {actionAlert.type === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{actionAlert.text}</span>
              </div>
            )}

            {activeTab === 'dashboard' && (
              <RoleDashboardView employee={employee} onNavigateTab={handleSelectSidebarTab} />
            )}

            {activeTab === 'notifications' && (
              <PortalNotificationsPanel onNavigateTab={handleSelectSidebarTab} />
            )}

            {(() => {
              if (activeTab === 'dashboard' || activeTab === 'notifications') return null;

              const hubConfig = getSectionHubConfig(activeTab, employee);
              if (hubConfig && !activeSubCard) {
                return (
                  <SectionSubMenuHub
                    title={hubConfig.title}
                    subtitle={hubConfig.subtitle}
                    icon={hubConfig.icon}
                    cards={hubConfig.cards}
                    onSelectCard={(card) => setActiveSubCard(card)}
                  />
                );
              }

              const backBar = hubConfig ? (
                <SubMenuBackBar
                  sectionTitle={hubConfig.title}
                  activeCardTitle={activeSubCard?.title}
                  onBack={() => setActiveSubCard(null)}
                />
              ) : null;

              const subProps = activeSubCard?.props || {};

              return (
                <div className="space-y-4">
                  {backBar}

                  {activeTab === 'web_management' && (
                    <WebManagementPanel
                      key={activeSubCard?.key || 'wm'}
                      employee={employee}
                      {...subProps}
                    />
                  )}

                  {activeTab === 'certificates' && (
                    <CertificateManagementPanel
                      key={activeSubCard?.key || 'cert'}
                      employee={employee}
                      {...subProps}
                    />
                  )}

                  {activeTab === 'verification' && (
                    <VerificationQueuePanel
                      key={activeSubCard?.key || 'ver'}
                      employee={employee}
                      onNavigateTab={handleSelectSidebarTab}
                      {...subProps}
                    />
                  )}

                  {activeTab === 'mapping' && (
                    <LocationMappingPanel
                      key={activeSubCard?.key || 'map'}
                      employee={employee}
                      {...subProps}
                    />
                  )}

                  {activeTab === 'modules' && (
                    <CentralModulesPanel
                      key={activeSubCard?.key || 'mod'}
                      employee={employee}
                      {...subProps}
                    />
                  )}

                  {activeTab === 'files' && (
                    <div className="space-y-6">
                      <DriveConnectionBanner
                        status={driveStatus}
                        loading={statusLoading}
                        oauthMessage={oauthMessage}
                        canManageOAuth={Boolean(employee?.roleDef?.canManageOAuth)}
                        onRefresh={loadDriveStatus}
                        onConnectOAuth={handleConnectOAuth}
                        connectingOAuth={connectingOAuth}
                      />

                      <DriveUploadPanel
                        employee={employee}
                        driveConnected={Boolean(driveStatus?.connected)}
                        onUploadSuccess={() => {
                          loadFiles();
                        }}
                      />

                      <DriveFileList
                        files={files}
                        loading={filesLoading}
                        employee={employee}
                        filters={filters}
                        onFiltersChange={setFilters}
                        onRefresh={loadFiles}
                        onViewFile={setDetailFile}
                        onReplaceFile={setReplaceFile}
                        onWorkflowAction={handleWorkflowAction}
                        onDeleteFile={handleDeleteFile}
                        busyFileId={busyFileId}
                      />
                    </div>
                  )}

                  {(activeTab === 'announcements_news' ||
                    ['announcements', 'news', 'events'].includes(activeTab)) && (
                    <EditorialManagementPanel
                      key={`${activeTab}_${activeSubCard?.key || 'ed'}`}
                      moduleType={subProps.moduleType || (activeTab === 'announcements_news' ? 'announcements' : activeTab)}
                      employee={employee}
                      driveConnected={Boolean(driveStatus?.connected)}
                      initialStatusFilter={subProps.initialStatusFilter || 'All'}
                      initialOpenCreate={Boolean(subProps.initialOpenCreate)}
                    />
                  )}

                  {activeTab === 'admin' && (
                    <AdministrationPanel
                      key={activeSubCard?.key || 'adm'}
                      employee={employee}
                      {...subProps}
                    />
                  )}

                  {(activeTab === 'employees' || activeTab === 'transfers') && (
                    <EmployeeTransferPanel employee={employee} onSelfUpdated={reloadProfile} />
                  )}

                  {activeTab === 'reports' && (
                    <ReportsExportPanel
                      key={activeSubCard?.key || 'rep'}
                      employee={employee}
                      {...subProps}
                    />
                  )}

                  {activeTab === 'profile' && (
                    <EmployeeProfileSettings employee={employee} onProfileUpdated={reloadProfile} />
                  )}
                </div>
              );
            })()}
          </div>
        </main>
      </div>

      {/* Sticky Bottom Footer */}
      <footer className="sticky bottom-0 z-30 shrink-0 border-t border-[#E2E8F0] bg-white/95 px-4 py-2.5 text-[11px] text-[#64748B] backdrop-blur-sm sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            &copy; 2026 <strong className="font-semibold text-[#166534]">Mana Ooru (మన ఊరు)</strong> &bull; Panchayat Raj &amp; Rural Development, Govt. of Andhra Pradesh.
          </span>
          <span className="font-bold text-[#334155]">Developed By LALSA SHAIK</span>
        </div>
      </footer>

      <ScrollToTopButton scrollContainerRef={mainScrollRef} bottomOffsetClass="bottom-14" />

      <DriveFileDetailModal fileRecord={detailFile} onClose={() => setDetailFile(null)} />

      <DriveReplaceModal
        fileRecord={replaceFile}
        onClose={() => setReplaceFile(null)}
        onReplaced={(updated) => {
          setFiles((prev) => prev.map((f) => (f.fileId === updated.fileId ? updated : f)));
          setActionAlert({
            type: 'success',
            text: `Replaced "${updated.fileName}" in Google Drive. Status reset to Draft for re-verification.`,
          });
        }}
      />
    </div>
  );
}

export default EmployeeDrivePage;
