import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Megaphone,
  ExternalLink,
  Info,
  AlertCircle,
  RefreshCw,
  Compass,
  Building2,
  Phone,
  Mail,
  MapPin,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { PanchayatHeader } from '../../components/panchayat/PanchayatHeader';
import { PublicFooter } from '../../components/layout/PublicFooter';
import { CatalogFilterBar } from '../../components/services/CatalogFilterBar';
import { PortalContextBanner } from '../../components/services/PortalContextBanner';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import { clearSavedLocationStorage } from '../../hooks/useLocationSelection';
import {
  getGrievanceInformation,
  filterGrievances,
} from '../../services/citizenServicesService';

export function PublicGrievancePage() {
  const navigate = useNavigate();
  const ctx = useOptionalPanchayatContext();

  const [grievanceState, setGrievanceState] = useState({
    loading: true,
    items: [],
    notice: null,
    error: null,
  });
  const [searchTerm, setSearchTerm] = useState('');

  const loadGrievances = async (panchayatId = null) => {
    setGrievanceState((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const res = await getGrievanceInformation(panchayatId);
      setGrievanceState({
        loading: false,
        items: res.items,
        notice: res.notice,
        error: null,
      });
    } catch {
      setGrievanceState({
        loading: false,
        items: [],
        notice: null,
        error: 'Unable to load public grievance information right now.',
      });
    }
  };

  useEffect(() => {
    if (ctx.hasRouteContext && ctx.loading) return;
    loadGrievances(ctx.panchayat?.panchayatId || null);
  }, [ctx.hasRouteContext, ctx.loading, ctx.panchayat?.panchayatId]);

  const filteredItems = useMemo(
    () => filterGrievances(grievanceState.items, { searchTerm }),
    [grievanceState.items, searchTerm]
  );

  const handleChangeLocation = () => {
    clearSavedLocationStorage();
    navigate('/public');
  };

  const mainBody = (
    <>
      {ctx.hasRouteContext && (
        <PortalContextBanner
          district={ctx.district}
          mandal={ctx.mandal}
          panchayat={ctx.panchayat}
          portalBackUrl={ctx.portalBaseUrl}
        />
      )}

      <PageHeader
        eyebrow="Public Grievance Information"
        title="Public Grievance Channels"
        description="Official Andhra Pradesh and Central Government grievance submission channels, step-by-step instructions, and authorized department contacts."
      />

      <section className="py-5 sm:py-7">
        <div className="mx-auto max-w-7xl space-y-6 px-4 sm:px-6 lg:px-8">
          <div className="flex items-start gap-3 rounded-xl border border-[#166534]/20 bg-emerald-50/70 px-4 py-3.5 text-xs leading-relaxed text-[#14532D] sm:text-sm">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" aria-hidden="true" />
            <span>
              <strong>Official Submission Guidance:</strong> Grievances must be submitted
              directly through the official State (PGRS Meekosam) or Central (CPGRAMS)
              portals or in person at your Grama / Ward Sachivalayam so you receive an
              official Petition / Registration ID.
            </span>
          </div>

          {grievanceState.notice && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 sm:text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span>{grievanceState.notice}</span>
            </div>
          )}

          {/* Active Panchayat Public Office Contact (when browsing inside a Panchayat) */}
          {ctx.hasRouteContext && ctx.contacts.length > 0 && (
            <div className="rounded-2xl border border-[#166534]/20 bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-[#1E293B]">
                Local Panchayat Office Contact ({ctx.panchayat?.panchayatName})
              </h2>
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {ctx.contacts.map((c) => (
                  <div
                    key={c.contactId}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs"
                  >
                    <p className="text-sm font-bold text-[#1E293B]">{c.name}</p>
                    {c.designation && (
                      <p className="font-medium text-[#166534]">{c.designation}</p>
                    )}
                    <div className="mt-3 space-y-1.5 text-[#64748B]">
                      {c.phone && (
                        <p className="flex items-center gap-2">
                          <Phone className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                          <span>{c.phone}</span>
                        </p>
                      )}
                      {c.email && (
                        <p className="flex items-center gap-2">
                          <Mail className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                          <span>{c.email}</span>
                        </p>
                      )}
                      {c.address && (
                        <p className="flex items-start gap-2">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                          <span className="whitespace-pre-line">{c.address}</span>
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <CatalogFilterBar
            categories={[]}
            searchTerm={searchTerm}
            onSearchChange={setSearchTerm}
            searchPlaceholder="Search PGRS Meekosam, CPGRAMS, Village Secretariat..."
            totalCount={grievanceState.items.length}
            filteredCount={filteredItems.length}
          />

          {grievanceState.loading ? (
            <Loading label="Loading grievance channels..." />
          ) : grievanceState.error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <AlertCircle className="mx-auto h-8 w-8 text-red-600" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-red-900">
                {grievanceState.error}
              </p>
              <div className="mt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  leftIcon={RefreshCw}
                  onClick={() => loadGrievances(ctx.panchayat?.panchayatId || null)}
                >
                  Retry
                </Button>
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <p className="text-base font-bold text-[#1E293B]">
                No matching grievance channels found
              </p>
              <div className="mt-4">
                <Button variant="secondary" size="sm" onClick={() => setSearchTerm('')}>
                  Clear Search
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {filteredItems.map((ch) => (
                <article
                  key={ch.channelId}
                  className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                        <Megaphone className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                        {ch.level}
                      </span>
                    </div>

                    <h2 className="mt-4 text-lg font-bold text-[#1E293B]">{ch.title}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
                      {ch.description}
                    </p>

                    {Array.isArray(ch.submissionInstructions) &&
                      ch.submissionInstructions.length > 0 && (
                        <div className="mt-4">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-[#1E293B]">
                            Submission Instructions
                          </h3>
                          <ol className="mt-2 list-decimal space-y-1.5 pl-4 text-xs leading-relaxed text-[#64748B]">
                            {ch.submissionInstructions.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                      )}

                    {ch.departmentContact && (
                      <p className="mt-4 flex items-start gap-1.5 rounded-xl bg-[#F8FAFC] p-3 text-xs font-medium text-[#1E293B]">
                        <Building2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]"
                          aria-hidden="true"
                        />
                        <span>{ch.departmentContact}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-5 border-t border-[#E2E8F0] pt-4">
                    {ch.officialPortalUrl ? (
                      <a
                        href={ch.officialPortalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#15803D]"
                      >
                        <span>Open Official Grievance Portal</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#166534]">
                        In-person submission at local Secretariat
                      </span>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );

  if (!ctx.hasRouteContext || ctx.insidePortalLayout) {
    return mainBody;
  }

  if (ctx.error) {
    return (
      <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
        <PanchayatHeader onChangeLocation={handleChangeLocation} />
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto h-10 w-10 text-[#F59E0B]" aria-hidden="true" />
            <h1 className="mt-4 text-xl font-bold text-[#1E293B]">
              Invalid Panchayat Context
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">{ctx.error}</p>
            <div className="mt-6">
              <Button variant="primary" size="sm" leftIcon={Compass} onClick={handleChangeLocation}>
                Change Location
              </Button>
            </div>
          </div>
        </main>
        <PublicFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <PanchayatHeader
        district={ctx.district}
        mandal={ctx.mandal}
        panchayat={ctx.panchayat}
        portalBaseUrl={ctx.portalBaseUrl}
        onChangeLocation={handleChangeLocation}
      />
      <main className="flex-1">{mainBody}</main>
      <PublicFooter />
    </div>
  );
}

export default PublicGrievancePage;
