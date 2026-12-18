import { History, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button';

export function DriveAuditLogPanel({ logs = [], loading, onRefresh }) {
  return (
    <section className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
            <History className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#1E293B]">
              File Activity &amp; Verification Audit Logs
            </h2>
            <p className="text-xs text-[#64748B]">
              Immutable record of uploads, replacements, deletions, verifications, approvals, and publications.
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={RefreshCw}
          onClick={onRefresh}
          disabled={loading}
        >
          Refresh Logs
        </Button>
      </div>

      {loading ? (
        <div className="mt-4 space-y-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 animate-pulse rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <p className="mt-6 text-center text-sm text-[#64748B]">
          No audit log entries recorded for your scope yet.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full divide-y divide-[#E2E8F0] text-left text-xs">
            <thead>
              <tr className="bg-[#F8FAFC] text-[11px] font-bold uppercase tracking-wider text-[#475569]">
                <th className="px-3 py-2.5">Timestamp</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Employee (9-Digit ID &amp; Role)</th>
                <th className="px-3 py-2.5">File / Drive ID</th>
                <th className="px-3 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((log) => (
                <tr key={log.logId} className="hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-3 py-2.5 text-[#475569]">
                    {log.timestamp ? new Date(log.timestamp).toLocaleString() : '—'}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#166534]">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-[#1E293B]">
                    <p className="font-semibold">{log.employeeName}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {log.employeeRole} &bull;{' '}
                      <span className="font-mono font-bold text-[#166534]">
                        ID: {log.employeeId || '—'}
                      </span>
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-[#475569]">
                    <p className="font-mono text-[11px]">{log.fileId || '—'}</p>
                    {log.relatedRecordId && (
                      <p className="text-[11px] text-[#64748B]">Ref: {log.relatedRecordId}</p>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-[#475569]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
