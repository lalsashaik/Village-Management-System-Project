import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  MapPin,
  AlertCircle,
  Compass,
  Info,
  Building2,
  Landmark,
  Vote,
  RefreshCw,
} from 'lucide-react';
import apLogo from '../../assets/images/aplogo.png';
import { Button } from '../../components/common/Button';
import { Loading } from '../../components/common/Loading';
import { LocationBreadcrumb } from '../../components/location/LocationBreadcrumb';
import { LocationSummary } from '../../components/location/LocationSummary';
import {
  getLocationLandingDetails,
  getLocalizedLocationName,
} from '../../services/locationService';
import { clearSavedLocationStorage } from '../../hooks/useLocationSelection';
import { useLanguage } from '../../context/LanguageContext';

export function LocationDetailPage() {
  const { districtId, mandalId, panchayatId } = useParams();
  const navigate = useNavigate();
  const { selectedLanguage } = useLanguage();

  const [stateData, setStateData] = useState({
    loading: true,
    details: null,
    error: null,
  });

  useEffect(() => {
    let isMounted = true;

    async function load() {
      setStateData({ loading: true, details: null, error: null });
      const decodedDistrict = decodeURIComponent(districtId || '');
      const decodedMandal = decodeURIComponent(mandalId || '');
      const decodedPanchayat = decodeURIComponent(panchayatId || '');

      const res = await getLocationLandingDetails(
        decodedDistrict,
        decodedMandal,
        decodedPanchayat
      );

      if (!isMounted) return;
      if (!res.isValid) {
        setStateData({
          loading: false,
          details: null,
          error: res.error || 'Selected location could not be verified.',
        });
        return;
      }

      setStateData({ loading: false, details: res, error: null });
    }

    load();
    return () => {
      isMounted = false;
    };
  }, [districtId, mandalId, panchayatId]);

  const handleChangeLocation = () => {
    clearSavedLocationStorage();
    navigate('/public');
  };

  if (stateData.loading) {
    return (
      <Loading
        label="Loading location details from Firebase..."
        fullScreen
      />
    );
  }

  if (stateData.error || !stateData.details) {
    return (
      <section className="flex min-h-[65vh] items-center justify-center bg-[#F8FAFC] px-4 py-16 sm:px-6 lg:px-8">
        <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#F59E0B]">
            <AlertCircle className="h-8 w-8" aria-hidden="true" />
          </div>
          <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#166534]">
            Invalid Location Selection
          </p>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1E293B]">
            Location Not Found
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
            {stateData.error}
          </p>
          <div className="mt-8 flex justify-center">
            <Button
              variant="primary"
              size="md"
              onClick={handleChangeLocation}
              leftIcon={Compass}
            >
              Select Another Village
            </Button>
          </div>
        </div>
      </section>
    );
  }

  const {
    state,
    district,
    mandal,
    panchayat,
    revenueDivision,
    mappedVillages,
    assemblyConstituencies,
    parliamentaryConstituencies,
  } = stateData.details;

  const displayDistrict = getLocalizedLocationName(
    district.districtName,
    district.districtNameTe,
    selectedLanguage
  );
  const displayMandal = getLocalizedLocationName(
    mandal.mandalName,
    mandal.mandalNameTe,
    selectedLanguage
  );
  const displayPanchayat = getLocalizedLocationName(
    panchayat.panchayatName,
    panchayat.panchayatNameTe,
    selectedLanguage
  );

  return (
    <>
      {/* Top Location Landing Banner */}
      <section className="border-b border-[#E2E8F0] bg-gradient-to-br from-emerald-50/80 via-[#F8FAFC] to-amber-50/40 py-10 sm:py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <LocationBreadcrumb
            district={district}
            mandal={mandal}
            panchayat={panchayat}
          />

          <div className="mt-5 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-4">
              <img
                src={apLogo}
                alt="Andhra Pradesh Logo"
                className="h-14 w-14 shrink-0 object-contain"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#14532D] px-3 py-0.5 text-xs font-semibold text-white">
                    <MapPin className="h-3 w-3 text-[#F59E0B]" aria-hidden="true" />
                    {state?.name || 'Andhra Pradesh'}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-3 py-0.5 text-xs font-bold text-[#166534] ring-1 ring-[#166534]/20">
                    Gram Panchayat Portal
                  </span>
                </div>

                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-4xl">
                  {displayPanchayat}
                </h1>
                <p className="mt-1 text-sm text-[#64748B] sm:text-base">
                  {displayMandal} Mandal &bull; {displayDistrict} District &bull;{' '}
                  {state?.name || 'Andhra Pradesh'}
                </p>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              leftIcon={RefreshCw}
              onClick={handleChangeLocation}
            >
              Change Location
            </Button>
          </div>
        </div>
      </section>

      {/* Summary, Mapped Villages, and Constituencies */}
      <section className="py-10 sm:py-14">
        <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
          <LocationSummary
            district={district}
            mandal={mandal}
            panchayat={panchayat}
            onChangeLocation={handleChangeLocation}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Administrative & Mapped Villages Card */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1E293B]">
                    Administrative &amp; Village Mapping
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Revenue Division &amp; Revenue Villages under this Panchayat
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Revenue Division
                  </p>
                  <p className="mt-1 text-sm font-bold text-[#1E293B]">
                    {revenueDivision?.revenueDivisionName || 'Not specified in current node'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Mapped Revenue Villages ({mappedVillages.length})
                  </p>
                  {mappedVillages.length > 0 ? (
                    <ul className="mt-2 flex flex-wrap gap-2">
                      {mappedVillages.map((v) => (
                        <li
                          key={v.villageId}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#1E293B]"
                        >
                          <Landmark className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                          <span>
                            {getLocalizedLocationName(
                              v.villageName,
                              v.villageNameTe,
                              selectedLanguage
                            )}
                          </span>
                          <span className="text-[11px] font-normal text-[#64748B]">
                            ({v.locationType})
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs text-[#64748B]">
                      Village-to-Panchayat mapping records are not yet attached for this
                      node.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Constituencies Mapping Card */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                  <Vote className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#1E293B]">
                    Constituency Mappings
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Verified Assembly &amp; Parliamentary Constituency boundaries
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Assembly Constituency
                  </p>
                  {assemblyConstituencies.length > 0 ? (
                    <ul className="mt-1.5 space-y-1">
                      {assemblyConstituencies.map((ac) => (
                        <li
                          key={ac.constituencyId}
                          className="text-sm font-bold text-[#1E293B]"
                        >
                          {ac.constituencyName}
                          {ac.constituencyCode ? ` (AC #${ac.constituencyCode})` : ''}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-[#64748B]">
                      Assembly constituency mapping pending verification.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                    Parliamentary Constituency
                  </p>
                  {parliamentaryConstituencies.length > 0 ? (
                    <ul className="mt-1.5 space-y-1">
                      {parliamentaryConstituencies.map((pc) => (
                        <li
                          key={pc.constituencyId}
                          className="text-sm font-bold text-[#1E293B]"
                        >
                          {pc.constituencyName}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs text-[#64748B]">
                      Parliamentary constituency mapping pending verification.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Upcoming Modules Placeholder Notice */}
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#D97706]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-amber-950">
                  Detailed Village Information Modules
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-amber-950">
                  Detailed village facilities, public institutions, local notices, and
                  department records for this Panchayat will be enabled in upcoming
                  milestones.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

export default LocationDetailPage;
