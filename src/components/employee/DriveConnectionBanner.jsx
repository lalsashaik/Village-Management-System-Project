import { AlertTriangle, CheckCircle2, Cloud, ExternalLink, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button';

export function DriveConnectionBanner({
  status,
  loading,
  oauthMessage,
  canManageOAuth,
  onRefresh,
  onConnectOAuth,
  connectingOAuth,
}) {
  const isConnected = Boolean(status?.connected);

  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
              isConnected ? 'bg-emerald-50 text-[#166534]' : 'bg-amber-50 text-[#F59E0B]'
            }`}
          >
            {isConnected ? (
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Cloud className="h-6 w-6" aria-hidden="true" />
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#1E293B]">
                VMS-AP Site Storage (Google Drive)
              </h2>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                  loading
                    ? 'border-slate-200 bg-slate-100 text-slate-600'
                    : isConnected && status?.rtdbSyncMode
                    ? 'border-sky-200 bg-sky-50 text-[#0B4EA2]'
                    : isConnected
                    ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {loading
                  ? 'Checking...'
                  : isConnected && status?.rtdbSyncMode
                  ? 'Synced via RTDB Index'
                  : isConnected
                  ? 'Always Connected'
                  : status?.rtdbSyncMode
                  ? 'RTDB Index Mode'
                  : 'Setup Needed'}
              </span>
              {status?.authMode && (
                <span className="rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                  Mode: {status.authMode === 'service_account' ? 'Service Account' : 'OAuth 2.0'}
                </span>
              )}
            </div>

            {isConnected ? (
              <div className="mt-1 space-y-0.5 text-xs text-[#64748B]">
                <p>
                  Account:{' '}
                  <strong className="text-[#1E293B]">
                    {status?.connectedAccount?.email || 'Authorized Google Account'}
                  </strong>
                  {' • '}Root Folder:{' '}
                  <strong className="text-[#1E293B]">
                    {status?.rootFolder?.name || status?.rootFolderName || 'VMS-AP'}
                  </strong>
                  {status?.rootFolder?.id && (
                    <span className="ml-1 text-[11px] text-[#64748B]">
                      (ID: {status.rootFolder.id})
                    </span>
                  )}
                </p>
                {status?.rtdbSyncMode && (
                  <p className="text-[11px] text-[#0B4EA2]">
                    Showing synced Drive files &amp; folders from Firebase RTDB ({status?.totalSyncedFiles || 0} indexed).
                    Deploy the Node API backend (render.yaml) + set VITE_API_BASE_URL for live uploads/OAuth.
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-xs text-amber-800">
                {status?.error ||
                  'Connect the VMS-AP Google Drive folder once to enable site-wide persistent storage for all employees.'}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={onRefresh}
            disabled={loading}
          >
            Refresh Status
          </Button>

          {(!isConnected || canManageOAuth) &&
            status?.authMode !== 'service_account' &&
            !status?.rtdbSyncMode && (
            <Button
              variant="primary"
              size="sm"
              rightIcon={ExternalLink}
              onClick={onConnectOAuth}
              disabled={connectingOAuth || !status?.oauthConfigured}
            >
              {connectingOAuth
                ? 'Opening Google...'
                : isConnected
                ? 'Reconnect Site Drive'
                : 'Connect Site Google Drive'}
            </Button>
          )}
        </div>
      </div>

      {oauthMessage && (
        <div
          className={`mt-3 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
            oauthMessage.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{oauthMessage.text}</span>
        </div>
      )}
    </section>
  );
}
