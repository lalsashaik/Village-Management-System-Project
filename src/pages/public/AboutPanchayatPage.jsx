import { useCallback, useEffect, useState } from 'react';
import { ref } from 'firebase/database';
import { database } from '../../config/firebase';
import { useRealtimeSync } from '../../hooks/useRealtimeSync';
import {
  ArrowLeft,
  Building2,
  Bus,
  Compass,
  Droplets,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Mail,
  MapPin,
  Phone,
  Radio,
  RefreshCw,
  ShieldCheck,
  Sprout,
  Trees,
  Users,
  Zap,
} from 'lucide-react';
import { useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';
import { NameInitialsAvatar } from '../../components/common/NameInitialsAvatar';
import { fetchPublicAboutPanchayat } from '../../services/portalApiService';

function hasVal(v) {
  return v !== null && v !== undefined && String(v).trim() !== '';
}

function MetricCard({ label, value }) {
  const { t } = useAutoTranslate();
  return (
    <div className="min-w-0 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">{t(label)}</dt>
      <dd className="mt-0.5 break-words [overflow-wrap:anywhere] text-sm font-extrabold text-[#1E293B]">
        {hasVal(value) ? value : '—'}
      </dd>
    </div>
  );
}

function RepresentativeCard({ title, rep }) {
  const { t } = useAutoTranslate();
  return (
    <article className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
      <div className="flex items-center justify-between gap-2 border-b border-[#F1F5F9] pb-3">
        <h3 className="text-sm font-extrabold text-[#14532D]">{t(title)}</h3>
        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
          {t('Local Administration')}
        </span>
      </div>

      {!rep ? (
        <p className="mt-4 text-xs text-[#64748B]">
          {t('Information not yet added in Local Administration.')}
        </p>
      ) : (
        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start">
          <NameInitialsAvatar
            name={rep.fullName || title}
            gender={rep.gender}
            photoUrl={rep.photoUrl}
            driveFileId={rep.driveFileId}
            alt={rep.fullName || title}
            className="h-16 w-16 rounded-2xl border border-emerald-200"
            textClassName="text-lg"
          />
          <dl className="grid flex-1 grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            <div className="sm:col-span-2 min-w-0">
              <dt className="text-[10px] font-bold uppercase text-[#64748B]">{t('Name')}</dt>
              <dd className="break-words [overflow-wrap:anywhere] text-sm font-extrabold text-[#1E293B]">
                {rep.fullName || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-[#64748B]">{t('Gender')}</dt>
              <dd className="font-semibold text-[#1E293B]">{rep.gender || '—'}</dd>
            </div>
            {hasVal(rep.assignedWard) && (
              <div>
                <dt className="text-[10px] font-bold uppercase text-[#64748B]">
                  {t('Ward Number')}
                </dt>
                <dd className="font-semibold text-[#1E293B]">{rep.assignedWard}</dd>
              </div>
            )}
            <div>
              <dt className="text-[10px] font-bold uppercase text-[#64748B]">
                {t('Highest Education Qualification')}
              </dt>
              <dd className="font-semibold text-[#1E293B]">
                {rep.educationQualification || '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-bold uppercase text-[#64748B]">
                {t('Phone Number')}
              </dt>
              <dd className="font-semibold text-[#1E293B]">{rep.phoneNumber || '—'}</dd>
            </div>
            {hasVal(rep.emailId) && (
              <div className="sm:col-span-2 min-w-0">
                <dt className="text-[10px] font-bold uppercase text-[#64748B]">{t('Email ID')}</dt>
                <dd className="break-words [overflow-wrap:anywhere] font-semibold text-[#166534]">
                  {rep.emailId}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </article>
  );
}

export function AboutPanchayatPage() {
  const outlet = useOutletContext() || {};
  const params = useParams();
  const navigate = useNavigate();
  const { t } = useAutoTranslate();

  const data = outlet.data || {};
  const portalBaseUrl = outlet.portalBaseUrl || '';
  const locationContext = data.locationContext || {};

  const district = outlet.district || locationContext.district || {};
  const mandal = outlet.mandal || locationContext.mandal || {};
  const panchayat = outlet.panchayat || locationContext.panchayat || {};
  const revenueDivision = locationContext.revenueDivision || null;
  const assemblyConstituencies = locationContext.assemblyConstituencies || [];
  const parliamentaryConstituencies = locationContext.parliamentaryConstituencies || [];
  const mappedVillages = locationContext.mappedVillages || [];
  const profile = data.profile || {};

  const districtId = district.districtId || params.districtId || '';
  const mandalId = mandal.mandalId || params.mandalId || '';
  const panchayatId = panchayat.panchayatId || params.panchayatId || '';

  const [aboutData, setAboutData] = useState(null);
  const [localAdmin, setLocalAdmin] = useState({ sarpanch: null, secretary: null, wardMembers: [] });
  const [apiConstituencies, setApiConstituencies] = useState({ assembly: [], parliamentary: [] });
  const [loading, setLoading] = useState(true);

  const loadAbout = useCallback(
    async ({ silent = false } = {}) => {
      if (!panchayatId) {
        if (!silent) setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res = await fetchPublicAboutPanchayat({ districtId, mandalId, panchayatId });
        setAboutData(res.aboutProfile || null);
        setLocalAdmin(
          res.localAdministration || { sarpanch: null, secretary: null, wardMembers: [] }
        );
        setApiConstituencies(res.constituencies || { assembly: [], parliamentary: [] });
      } catch {
        if (!silent) {
          setAboutData(null);
          setApiConstituencies({ assembly: [], parliamentary: [] });
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [districtId, mandalId, panchayatId]
  );

  useEffect(() => {
    loadAbout({ silent: false });
  }, [loadAbout]);

  useRealtimeSync(
    () => [ref(database, 'vms/webManagement'), ref(database, 'vms/administration')],
    () => loadAbout({ silent: true }),
    [districtId, mandalId, panchayatId],
    { enabled: Boolean(panchayatId) }
  );

  const panchayatTitle = t(
    aboutData?.basicInfo?.panchayatName || profile?.name || panchayat?.panchayatName,
    profile?.nameTe || panchayat?.panchayatNameTe
  );
  const districtTitle = t(district?.districtName, district?.districtNameTe);
  const mandalTitle = t(mandal?.mandalName, mandal?.mandalNameTe);
  const revDivTitle = revenueDivision?.revenueDivisionName
    ? t(revenueDivision.revenueDivisionName, revenueDivision.revenueDivisionNameTe)
    : '';

  const basicInfo = aboutData?.basicInfo || {};
  const revenueVillages =
    Array.isArray(aboutData?.revenueVillages) && aboutData.revenueVillages.length > 0
      ? aboutData.revenueVillages
      : mappedVillages.map((v, i) => ({
          sno: i + 1,
          villageCode: v.villageCode || '—',
          villageName: t(v.villageName, v.villageNameTe),
          confirmRevenueVillage: 'Yes',
          statusOfRevenueVillage: v.status || 'Active',
        }));
  const habitations = Array.isArray(aboutData?.habitations) ? aboutData.habitations : [];
  const census = aboutData?.census2011 || {};
  const office = aboutData?.officeDetails || {};
  const secretariats = Array.isArray(aboutData?.secretariatDetails)
    ? aboutData.secretariatDetails
    : [];
  const infra = aboutData?.infrastructure || {};
  const eduList = Array.isArray(infra.educationalInstitutions) ? infra.educationalInstitutions : [];
  const healthList = Array.isArray(infra.healthcareFacilities) ? infra.healthcareFacilities : [];
  const agri = aboutData?.agricultureEmployment || {};
  const social = aboutData?.socialCultural || {};

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-3 py-6 sm:px-5 lg:px-6">
      {/* Executive Summary Banner with Back Arrow left of title */}
      <section className="overflow-hidden rounded-3xl border border-emerald-900/15 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-[#14532D] via-[#166534] to-[#0F766E] px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => navigate(portalBaseUrl || '/public')}
                aria-label={t('Back')}
                title={t('Back')}
                className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FCD34D]">
                  {t('Panchayat Profile View')} &bull; {districtTitle} &bull; {mandalTitle}
                </p>
                <h1 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {panchayatTitle} {t('Gram Panchayat')}
                </h1>
                {revDivTitle && (
                  <p className="mt-0.5 text-xs text-emerald-100">
                    {t('Revenue Division')}: {revDivTitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {hasVal(basicInfo.geographicalAreaSqKm) && (
                <div className="rounded-xl bg-white/15 px-3.5 py-2 text-center ring-1 ring-white/20">
                  <p className="text-[10px] font-bold uppercase text-emerald-100">
                    {t('Area (sq.kms)')}
                  </p>
                  <p className="text-base font-extrabold text-white">
                    {basicInfo.geographicalAreaSqKm}
                  </p>
                </div>
              )}
              {hasVal(basicInfo.numberOfHouseholds) && (
                <div className="rounded-xl bg-white/15 px-3.5 py-2 text-center ring-1 ring-white/20">
                  <p className="text-[10px] font-bold uppercase text-emerald-100">
                    {t('Households')}
                  </p>
                  <p className="text-base font-extrabold text-white">
                    {basicInfo.numberOfHouseholds}
                  </p>
                </div>
              )}
              {hasVal(census?.total?.total) && (
                <div className="rounded-xl bg-[#F59E0B] px-3.5 py-2 text-center text-[#14532D] shadow-xs">
                  <p className="text-[10px] font-bold uppercase">{t('2011 Census Total')}</p>
                  <p className="text-base font-extrabold">{census.total.total}</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Basic Information & Narrative */}
        <div className="space-y-4 p-5 sm:p-6">
          {(() => {
            const resolvedAssembly =
              apiConstituencies.assembly?.length > 0
                ? apiConstituencies.assembly
                : assemblyConstituencies;
            const resolvedParliamentary =
              apiConstituencies.parliamentary?.length > 0
                ? apiConstituencies.parliamentary
                : parliamentaryConstituencies;

            const assemblyText =
              resolvedAssembly.length > 0
                ? resolvedAssembly
                    .map((ac) => t(ac.name || ac.constituencyName, ac.nameTe || ac.constituencyNameTe))
                    .join(', ')
                : '—';

            const parliamentaryText =
              resolvedParliamentary.length > 0
                ? resolvedParliamentary
                    .map((pc) => t(pc.name || pc.constituencyName, pc.nameTe || pc.constituencyNameTe))
                    .join(', ')
                : '—';

            return (
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
                <MetricCard label="Panchayat" value={panchayatTitle} />
                <MetricCard label="Geographical Area (sq.kms)" value={basicInfo.geographicalAreaSqKm} />
                <MetricCard label="Number of Households" value={basicInfo.numberOfHouseholds} />
                <MetricCard label="District" value={districtTitle} />
                <MetricCard label="Mandal" value={mandalTitle} />
                <MetricCard label="Assembly Constituency" value={assemblyText} />
                <MetricCard label="Parliamentary Constituency" value={parliamentaryText} />
              </dl>
            );
          })()}

          {(hasVal(basicInfo.aboutNarrative) || hasVal(basicInfo.highlights)) && (
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4">
              {hasVal(basicInfo.aboutNarrative) && (
                <p className="whitespace-pre-line text-sm leading-relaxed text-[#334155]">
                  {t(basicInfo.aboutNarrative)}
                </p>
              )}
              {hasVal(basicInfo.highlights) && (
                <p className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#14532D] ring-1 ring-emerald-200">
                  {t(basicInfo.highlights)}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {loading ? (
        <Loading label={t('Loading Panchayat Profile...')} />
      ) : (
        <>
          {/* Revenue Villages & Habitations */}
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-7">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                <Landmark className="h-4 w-4 text-[#166534]" />
                <span>{t('Revenue Village Details')}</span>
              </h2>
              {revenueVillages.length === 0 ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  {t('Revenue village records not yet published.')}
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                        <th className="px-3 py-2">S.No</th>
                        <th className="px-3 py-2">Revenue Village Code</th>
                        <th className="px-3 py-2">Name of Revenue Village</th>
                        <th className="px-3 py-2">Confirm Revenue Village</th>
                        <th className="px-3 py-2">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {revenueVillages.map((rv, i) => (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-semibold">{rv.sno || i + 1}</td>
                          <td className="px-3 py-2 font-mono font-semibold text-[#166534]">
                            {rv.villageCode || '—'}
                          </td>
                          <td className="px-3 py-2 font-bold text-[#1E293B]">{rv.villageName}</td>
                          <td className="px-3 py-2">{rv.confirmRevenueVillage || '—'}</td>
                          <td className="px-3 py-2">
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-[#166534]">
                              {rv.statusOfRevenueVillage || '—'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-5">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                <Home className="h-4 w-4 text-[#166534]" />
                <span>{t('Habitation Details')}</span>
              </h2>
              {habitations.length === 0 ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  {t('Habitation details not yet published.')}
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                        <th className="px-3 py-2">S.No</th>
                        <th className="px-3 py-2">Names of Habitation</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {habitations.map((hab, i) => (
                        <tr key={i} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-semibold">{hab.sno || i + 1}</td>
                          <td className="px-3 py-2 font-bold text-[#1E293B]">
                            {hab.habitationName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Census-Demographic Data (2011 Census) */}
          {aboutData?.census2011 && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                <Users className="h-4 w-4 text-[#166534]" />
                <span>{t('Census-Demographic Data (As per 2011 Census)')}</span>
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                      <th className="px-3 py-2.5">Gender</th>
                      <th className="px-3 py-2.5">Scheduled Caste Population</th>
                      <th className="px-3 py-2.5">Scheduled Tribe Population</th>
                      <th className="px-3 py-2.5">Others Population</th>
                      <th className="px-3 py-2.5">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {[
                      { key: 'male', label: 'Male' },
                      { key: 'female', label: 'Female' },
                      { key: 'othersGender', label: 'Others' },
                      { key: 'total', label: 'Total', bold: true },
                    ].map((row) => {
                      const r = census[row.key] || {};
                      return (
                        <tr
                          key={row.key}
                          className={row.bold ? 'bg-emerald-50/70 font-extrabold text-[#14532D]' : ''}
                        >
                          <td className="px-3 py-2.5 font-bold">{row.label}</td>
                          <td className="px-3 py-2.5">{r.sc || '0'}</td>
                          <td className="px-3 py-2.5">{r.st || '0'}</td>
                          <td className="px-3 py-2.5">{r.others || '0'}</td>
                          <td className="px-3 py-2.5 font-bold">{r.total || '0'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Local Administration Representatives (Live from Local Administration Section) */}
          <section className="space-y-4">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              <RepresentativeCard title="Panchayat Sarpanch" rep={localAdmin.sarpanch} />
              <RepresentativeCard title="Upa-Sarpanch" rep={localAdmin.upaSarpanch} />
              <RepresentativeCard title="Panchayat Secretary" rep={localAdmin.secretary} />
            </div>

            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                  <ShieldCheck className="h-4 w-4 text-[#166534]" />
                  <span>{t('Ward Member Details')}</span>
                </h2>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#166534]">
                  {t('Fetched from Local Administration')}
                </span>
              </div>

              {localAdmin.wardMembers?.length === 0 ? (
                <p className="mt-3 text-xs text-[#64748B]">
                  {t('Ward member details have not yet been added in Local Administration.')}
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                        <th className="px-3 py-2">S.No</th>
                        <th className="px-3 py-2">Ward Number</th>
                        <th className="px-3 py-2">Name of the Ward Member</th>
                        <th className="px-3 py-2">Gender</th>
                        <th className="px-3 py-2">Qualification</th>
                        <th className="px-3 py-2">Phone Number</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {localAdmin.wardMembers.map((w, idx) => (
                        <tr key={w.recordId || idx} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2 font-semibold">{w.sno || idx + 1}</td>
                          <td className="px-3 py-2 font-bold text-[#166534]">{w.wardNumber || '—'}</td>
                          <td className="px-3 py-2 font-bold text-[#1E293B]">{w.fullName || '—'}</td>
                          <td className="px-3 py-2">{w.gender || '—'}</td>
                          <td className="px-3 py-2">{w.qualification || '—'}</td>
                          <td className="px-3 py-2 font-mono">{w.phoneNumber || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>

          {/* Panchayat Office Details & Secretariat Details */}
          {aboutData && (
            <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-7">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                  <Building2 className="h-4 w-4 text-[#166534]" />
                  <span>{t('Panchayat Office Details')}</span>
                </h2>
                <dl className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  <MetricCard label="Panchayat Office Address" value={office.officeAddress} />
                  <MetricCard label="Phone Number" value={office.phoneNumber} />
                  <MetricCard label="Email ID" value={office.emailId} />
                  <MetricCard label="TAN Number" value={office.tanNumber} />
                  <MetricCard label="DDO Code" value={office.ddoCode} />
                  <MetricCard label="GP Building Name" value={office.gpBuildingName} />
                  <MetricCard label="GP Office Latitude" value={office.gpOfficeLatitude} />
                  <MetricCard label="GP Office Longitude" value={office.gpOfficeLongitude} />
                  <MetricCard label="Own / Rental" value={office.ownershipType} />
                </dl>
              </div>

              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs lg:col-span-5">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                  <MapPin className="h-4 w-4 text-[#166534]" />
                  <span>{t('Secretariat Details')}</span>
                </h2>
                {secretariats.length === 0 ? (
                  <p className="mt-3 text-xs text-[#64748B]">
                    {t('Secretariat details not yet published.')}
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                          <th className="px-2.5 py-2">S.No</th>
                          <th className="px-2.5 py-2">Secretariat Code</th>
                          <th className="px-2.5 py-2">Name of Secretariats</th>
                          <th className="px-2.5 py-2">Ownership</th>
                          <th className="px-2.5 py-2">Rent/Mo</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {secretariats.map((sec, idx) => (
                          <tr key={idx}>
                            <td className="px-2.5 py-2 font-semibold">{sec.sno || idx + 1}</td>
                            <td className="px-2.5 py-2 font-mono font-bold text-[#166534]">
                              {sec.secretariatCode || '—'}
                            </td>
                            <td className="px-2.5 py-2 font-bold text-[#1E293B]">
                              {sec.secretariatName}
                            </td>
                            <td className="px-2.5 py-2">{sec.buildingOwnership || '—'}</td>
                            <td className="px-2.5 py-2">{sec.rentPerMonth ?? '0'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Infrastructure and Facilities */}
          {aboutData && (
            <section className="space-y-5">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                {/* Educational Institutions */}
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                    <GraduationCap className="h-4 w-4 text-[#166534]" />
                    <span>{t('Infrastructure & Facilities — Educational Institutions')}</span>
                  </h2>
                  {eduList.length === 0 ? (
                    <p className="mt-3 text-xs text-[#64748B]">No records yet.</p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                            <th className="px-3 py-2">Sl / No</th>
                            <th className="px-3 py-2">Educational Institutions</th>
                            <th className="px-3 py-2">Maintained by</th>
                            <th className="px-3 py-2">Name of Institution</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {eduList.map((ed, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-semibold">{ed.sno || idx + 1}</td>
                              <td className="px-3 py-2">{ed.category}</td>
                              <td className="px-3 py-2">{ed.maintainedBy}</td>
                              <td className="px-3 py-2 font-bold text-[#1E293B]">
                                {ed.institutionName}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Healthcare Facilities */}
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                    <HeartPulse className="h-4 w-4 text-[#166534]" />
                    <span>{t('HealthCare Facilities')}</span>
                  </h2>
                  {healthList.length === 0 ? (
                    <p className="mt-3 text-xs text-[#64748B]">No records yet.</p>
                  ) : (
                    <div className="mt-3 overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-bold uppercase text-[#475569]">
                            <th className="px-3 py-2">Sl / No</th>
                            <th className="px-3 py-2">Healthcare Facility</th>
                            <th className="px-3 py-2">Maintained by</th>
                            <th className="px-3 py-2">Name of Facility</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {healthList.map((hf, idx) => (
                            <tr key={idx}>
                              <td className="px-3 py-2 font-semibold">{hf.sno || idx + 1}</td>
                              <td className="px-3 py-2">{hf.facilityType}</td>
                              <td className="px-3 py-2">{hf.maintainedBy}</td>
                              <td className="px-3 py-2 font-bold text-[#1E293B]">
                                {hf.facilityName}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Water, Sanitation, Transportation, Electricity, Communication */}
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                    <Droplets className="h-4 w-4" />
                    <span>{t('Water Supply Sources')}</span>
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <MetricCard label="Wells" value={infra.waterSupply?.wells} />
                    <MetricCard label="Borewells / Handpumps" value={infra.waterSupply?.borewellsHandpumps} />
                    <MetricCard label="Pipelines (In kms)" value={infra.waterSupply?.pipelinesKm} />
                    <MetricCard label="OHSR" value={infra.waterSupply?.ohsr} />
                    <MetricCard label="CPWS" value={infra.waterSupply?.cpws} />
                    <MetricCard label="PWS" value={infra.waterSupply?.pws} />
                  </dl>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                    <Compass className="h-4 w-4" />
                    <span>{t('Sanitation and Facilities')}</span>
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <MetricCard label="Individual Toilets" value={infra.sanitation?.individualToilets} />
                    <MetricCard label="Community Toilets" value={infra.sanitation?.communityToilets} />
                    <MetricCard label="Solid Wealth Processing Centre" value={infra.sanitation?.solidWasteProcessingCentre} />
                    <MetricCard label="Non Operational" value={infra.sanitation?.nonOperational} />
                    <MetricCard label="Drains (In kms)" value={infra.sanitation?.drainsKm} />
                  </dl>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                    <Bus className="h-4 w-4" />
                    <span>{t('Transportation Facilities')}</span>
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <MetricCard label="CC Roads" value={infra.transportation?.ccRoads} />
                    <MetricCard label="BT Roads" value={infra.transportation?.btRoads} />
                    <MetricCard label="Earthen / Metal" value={infra.transportation?.earthenMetalRoads} />
                    <MetricCard label="Public Transportation Availability" value={infra.transportation?.publicTransportationAvailability} />
                  </dl>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                    <Zap className="h-4 w-4" />
                    <span>{t('Electricity & Power Supply Details')}</span>
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <MetricCard label="Number of Electric Poles" value={infra.electricity?.electricPoles} />
                    <MetricCard label="Number of Street Lights" value={infra.electricity?.streetLights} />
                    <MetricCard label="Third Wire for Street Lighting" value={infra.electricity?.thirdWireStreetLighting} />
                    <MetricCard label="CCMS Box" value={infra.electricity?.ccmsBox} />
                  </dl>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                    <Radio className="h-4 w-4" />
                    <span>{t('Communication Facilities')}</span>
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <MetricCard label="Post Office" value={infra.communication?.postOffice} />
                    <MetricCard label="Mobile Network Coverage" value={infra.communication?.mobileNetworkCoverage} />
                    <MetricCard label="Internet Access" value={infra.communication?.internetAccess} />
                    <MetricCard label="Cell Towers" value={infra.communication?.cellTowers} />
                  </dl>
                </div>

                <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
                  <h3 className="flex items-center gap-2 text-sm font-extrabold text-[#14532D]">
                    <Sprout className="h-4 w-4" />
                    <span>{t('Agriculture, Income & Employment Schemes')}</span>
                  </h3>
                  <dl className="mt-3 grid grid-cols-2 gap-2.5">
                    <MetricCard label="Major Crops" value={agri.majorCrops} />
                    <MetricCard label="Total Wage Seekers" value={agri.totalWageSeekers} />
                    <MetricCard label="Number of Job Cards" value={agri.numberOfJobCards} />
                  </dl>
                </div>
              </div>
            </section>
          )}

          {/* Social, Cultural, Welfare & Environmental Information */}
          {aboutData?.socialCultural && (
            <section className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-2xs">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-[#1E293B]">
                <Trees className="h-4 w-4 text-[#166534]" />
                <span>
                  {t(
                    'Social & Cultural Information, Welfare Programs & Environmental Information'
                  )}
                </span>
              </h2>
              <dl className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                <MetricCard label="Hindu" value={social.hindu} />
                <MetricCard label="Muslim" value={social.muslim} />
                <MetricCard label="Christian" value={social.christian} />
                <MetricCard label="Others" value={social.othersReligion} />
                <MetricCard label="Community Centres" value={social.communityCentres} />
                <MetricCard label="Historic Sites" value={social.historicSites} />
                <MetricCard label="Festivals Celebrated" value={social.festivalsCelebrated} />
                <MetricCard label="Languages Spoken" value={social.languagesSpoken} />
                <MetricCard label="Self Help Groups" value={social.selfHelpGroups} />
                <MetricCard label="Registered Women" value={social.registeredWomen} />
                <MetricCard label="Youth Clubs" value={social.youthClubs} />
                <MetricCard label="Forest Area (sq.kms)" value={social.forestAreaSqKm} />
                <MetricCard
                  label="Rivers / Water Bodies (sq.kms)"
                  value={social.riversWaterBodiesSqKm}
                />
              </dl>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default AboutPanchayatPage;
