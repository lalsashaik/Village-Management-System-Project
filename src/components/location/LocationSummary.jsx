import { MapPin, RefreshCw } from 'lucide-react';
import { Button } from '../common/Button';
import { LocationBreadcrumb } from './LocationBreadcrumb';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedLocationName } from '../../services/locationService';

export function LocationSummary({
  district,
  mandal,
  panchayat,
  onChangeLocation,
  changeTo = '/public',
}) {
  const { selectedLanguage } = useLanguage();

  if (!district && !mandal && !panchayat) {
    return null;
  }

  return (
    <div className="rounded-2xl border border-[#166534]/20 bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-[#166534]">
            Selected Panchayat Summary
          </p>
          <LocationBreadcrumb
            district={district}
            mandal={mandal}
            panchayat={panchayat}
          />
        </div>

        {onChangeLocation ? (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            onClick={onChangeLocation}
          >
            Change Location
          </Button>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={RefreshCw}
            to={changeTo}
          >
            Change Location
          </Button>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-[#E2E8F0] pt-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-[#F8FAFC] p-3.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            State
          </dt>
          <dd className="mt-1 inline-flex items-center gap-1.5 text-sm font-bold text-[#166534]">
            <MapPin className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
            <span>Andhra Pradesh</span>
          </dd>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] p-3.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            District
          </dt>
          <dd className="mt-1 text-sm font-bold text-[#1E293B]">
            {district
              ? getLocalizedLocationName(
                  district.districtName,
                  district.districtNameTe,
                  selectedLanguage
                )
              : '—'}
          </dd>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] p-3.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Mandal
          </dt>
          <dd className="mt-1 text-sm font-bold text-[#1E293B]">
            {mandal
              ? getLocalizedLocationName(
                  mandal.mandalName,
                  mandal.mandalNameTe,
                  selectedLanguage
                )
              : '—'}
          </dd>
        </div>

        <div className="rounded-xl bg-[#F8FAFC] p-3.5">
          <dt className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
            Gram Panchayat
          </dt>
          <dd className="mt-1 text-sm font-bold text-[#1E293B]">
            {panchayat
              ? getLocalizedLocationName(
                  panchayat.panchayatName,
                  panchayat.panchayatNameTe,
                  selectedLanguage
                )
              : '—'}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export default LocationSummary;
