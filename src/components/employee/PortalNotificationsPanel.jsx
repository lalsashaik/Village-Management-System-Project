import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCircle2, Clock, RefreshCw, AlertTriangle } from 'lucide-react';
import { fetchRoleDashboardSummary } from '../../services/portalApiService';
import { Button } from '../common/Button';

export function PortalNotificationsPanel({ onNavigateTab }) {
  const [notifications, setNotifications] = useState([]);
  const [filterType, setFilterType] = useState('All');
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchRoleDashboardSummary();
      setNotifications(data.notifications || []);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const filtered = notifications.filter((n) =>
    filterType === 'All' ? true : n.type === filterType
  );

  return (
    <section className="space-y-5">
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-[#F59E0B]">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#1E293B]">
                Employee Portal Notifications
              </h2>
              <p className="text-xs text-[#64748B]">
                Live updates for new submissions, pending verification, returned corrections,
                approvals, and administrative actions within your scope.
              </p>
            </div>
          </div>

          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={loadNotifications}
            disabled={loading}
          >
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-4">
          {[
            { key: 'All', label: 'All Alerts' },
            { key: 'pending_verification', label: 'Pending Verification' },
            { key: 'pending_approval', label: 'Pending Approval' },
            { key: 'correction_needed', label: 'Rejected / Returned' },
            { key: 'activity', label: 'Published & Account Updates' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilterType(f.key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                filterType === f.key
                  ? 'bg-[#166534] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] hover:bg-emerald-50 hover:text-[#166534]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-10 text-center text-xs text-[#64748B]">
          Loading notifications...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center text-xs text-[#64748B]">
          No notifications match this category.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => onNavigateTab(n.targetTab || 'verification')}
              className="flex w-full items-start justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 text-left shadow-2xs transition-colors hover:border-[#166534]/40 cursor-pointer"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#F8FAFC]">
                  {n.type === 'correction_needed' ? (
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                  ) : n.type === 'activity' ? (
                    <CheckCircle2 className="h-4 w-4 text-[#166534]" />
                  ) : (
                    <Clock className="h-4 w-4 text-[#F59E0B]" />
                  )}
                </div>
                <div>
                  <p className="text-xs font-bold text-[#1E293B]">{n.title}</p>
                  <p className="mt-0.5 text-xs text-[#64748B]">{n.description}</p>
                </div>
              </div>
              <span className="shrink-0 text-[10px] text-[#64748B]">
                {n.timestamp ? new Date(n.timestamp).toLocaleString() : ''}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
