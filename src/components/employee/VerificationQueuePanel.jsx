import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CheckSquare,
  FileBadge2,
  Flag,
  MessageSquareWarning,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { CERTIFICATE_STATUS_META } from '../../services/certificateApiService';
import {
  fetchVerificationQueue,
  transitionComplaintRecord,
} from '../../services/portalApiService';
import { Button } from '../common/Button';
import { Loading } from '../common/Loading';
import { AdvertisementPermissionPanel } from './AdvertisementPermissionPanel';

export function VerificationQueuePanel({ employee, onNavigateTab, initialKindFilter = 'All' }) {
  const roleKey = employee?.role;
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [kindFilter, setKindFilter] = useState(initialKindFilter);
  const [busyId, setBusyId] = useState(null);
  const [remarkTarget, setRemarkTarget] = useState(null); // { item, action }
  const [remarksInput, setRemarksInput] = useState('');
  const [alert, setAlert] = useState(null);
  const [openAdDesk, setOpenAdDesk] = useState(initialKindFilter === 'advertisement');

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchVerificationQueue({
        status: 'All',
        kind: kindFilter,
      });
      setItems(list);
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Unable to load verification queue.' });
    } finally {
      setLoading(false);
    }
  }, [kindFilter]);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const executeComplaintAction = async (item, action, remarks = '') => {
    setBusyId(item.queueId);
    setAlert(null);
    try {
      await transitionComplaintRecord({
        districtKey: item.districtKey,
        mandalKey: item.mandalKey,
        panchayatKey: item.panchayatKey,
        complaintId: item.complaintId,
        action,
        remarks,
      });
      setRemarkTarget(null);
      setRemarksInput('');
      setAlert({
        type: 'success',
        text: `Complaint "${item.id}" updated (${action}).`,
      });
      await loadQueue();
    } catch (err) {
      setAlert({ type: 'error', text: err.message || 'Failed to update complaint status.' });
    } finally {
      setBusyId(null);
    }
  };

  const pendingCertCount = items.filter((i) => i.sourceType === 'certificate').length;
  const pendingComplaintCount = items.filter((i) => i.sourceType === 'complaint').length;
  const pendingAdCount = items.filter((i) => i.sourceType === 'advertisement').length;

  if (openAdDesk) {
    return (
      <div className="space-y-4">
        <div>
          <Button
            size="sm"
            variant="secondary"
            leftIcon={ArrowLeft}
            onClick={() => {
              setOpenAdDesk(false);
              loadQueue();
            }}
          >
            Back to Pending Queue
          </Button>
        </div>
        <AdvertisementPermissionPanel
          employee={employee}
          initialStatusFilter={
            roleKey === 'verifier'
              ? 'pending_verifier'
              : roleKey === 'secretary'
              ? 'verified_pending_secretary'
              : 'All'
          }
        />
      </div>
    );
  }

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
              <CheckSquare className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                Pending Verification &amp; Approval Queue
              </h2>
              <p className="text-xs text-[#64748B]">
                Displays strictly pending certificate approvals and pending citizen complaints in your authorized scope.
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadQueue}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4">
          {[
            { key: 'All', label: `All Pending (${items.length})` },
            { key: 'certificate', label: `Pending Certificate Approvals (${pendingCertCount})` },
            { key: 'advertisement', label: `Advertisement Permissions (${pendingAdCount})` },
            { key: 'complaint', label: `Pending Complaints (${pendingComplaintCount})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setKindFilter(tab.key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                kindFilter === tab.key
                  ? 'bg-[#166534] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0] hover:bg-emerald-50 hover:text-[#166534]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {alert && (
        <div
          className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium ${
            alert.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          {alert.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{alert.text}</span>
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4">
          <Loading label="Loading pending certificates & complaints..." />
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#64748B]">
          No pending certificate approvals or pending complaints in your queue right now.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isCert = item.sourceType === 'certificate';
            const isAd = item.sourceType === 'advertisement';
            const badge =
              CERTIFICATE_STATUS_META[item.status] || CERTIFICATE_STATUS_META.pending_verifier;
            const isBusy = busyId === item.queueId;

            return (
              <article
                key={item.queueId}
                className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                          isCert
                            ? 'border-emerald-200 bg-emerald-50 text-[#166534]'
                            : isAd
                            ? 'border-sky-200 bg-sky-50 text-[#0B4EA2]'
                            : 'border-amber-200 bg-amber-50 text-amber-900'
                        }`}
                      >
                        {isCert ? (
                          <FileBadge2 className="h-3 w-3" />
                        ) : isAd ? (
                          <Flag className="h-3 w-3" />
                        ) : (
                          <MessageSquareWarning className="h-3 w-3" />
                        )}
                        <span>{item.moduleType}</span>
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold ${badge.badgeClass}`}
                      >
                        {badge.shortLabel}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#1E293B]">{item.title}</h3>
                    {item.description && (
                      <p className="text-xs text-[#475569]">{item.description}</p>
                    )}
                    <p className="text-[11px] text-[#64748B]">
                      {item.locationLabel} &bull; Citizen: {item.uploadedByName}
                      {item.mobileNumber ? ` (${item.mobileNumber})` : ''}
                      {item.createdAt
                        ? ` • ${new Date(item.createdAt).toLocaleDateString('en-IN')}`
                        : ''}
                    </p>
                    {(item.verifierRemarks || item.remarks) && (
                      <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-700">
                        <strong>Remarks:</strong> {item.verifierRemarks || item.remarks}
                      </p>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    {isAd && (
                      <button
                        type="button"
                        onClick={() => setOpenAdDesk(true)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] cursor-pointer"
                      >
                        <Flag className="h-3.5 w-3.5" />
                        <span>
                          {roleKey === 'verifier'
                            ? 'Collect Fee & Verify'
                            : roleKey === 'secretary'
                            ? 'Approve & Issue Permission'
                            : 'Open Banner Register'}
                        </span>
                      </button>
                    )}

                    {!isCert && !isAd && roleKey === 'verifier' && item.verifierState === 'pending' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setRemarkTarget({ item, action: 'verify' });
                          setRemarksInput('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Verify Complaint</span>
                      </button>
                    )}

                    {!isCert && !isAd &&
                      ['secretary', 'mandal_manager', 'district_manager', 'super_admin'].includes(
                        roleKey
                      ) && (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRemarkTarget({ item, action: 'resolve' });
                              setRemarksInput('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#14532D] cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Resolve Complaint</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setRemarkTarget({ item, action: 'reject' });
                              setRemarksInput('');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}
                  </div>
                </div>

                {remarkTarget?.item.queueId === item.queueId && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <input
                      type="text"
                      value={remarksInput}
                      onChange={(e) => setRemarksInput(e.target.value)}
                      placeholder={
                        remarkTarget.action === 'reject'
                          ? 'Enter mandatory rejection reason...'
                          : 'Enter verification / resolution notes...'
                      }
                      className="min-w-[220px] flex-1 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={isBusy || (remarkTarget.action === 'reject' && !remarksInput.trim())}
                      onClick={() =>
                        executeComplaintAction(item, remarkTarget.action, remarksInput.trim())
                      }
                      className="rounded-lg bg-[#166534] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-50 cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemarkTarget(null)}
                      className="rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs text-[#64748B] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
