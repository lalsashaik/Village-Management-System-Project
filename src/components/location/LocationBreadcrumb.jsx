import { ChevronRight, MapPin } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedLocationName } from '../../services/locationService';

export function LocationBreadcrumb({ district, mandal, panchayat }) {
  const { selectedLanguage } = useLanguage();

  const stateLabel = selectedLanguage === 'te' ? 'ఆంధ్రప్రదేశ్' : 'Andhra Pradesh';
  const districtLabel = district
    ? getLocalizedLocationName(
        district.districtName,
        district.districtNameTe,
        selectedLanguage
      )
    : null;
  const mandalLabel = mandal
    ? getLocalizedLocationName(
        mandal.mandalName,
        mandal.mandalNameTe,
        selectedLanguage
      )
    : null;
  const panchayatLabel = panchayat
    ? getLocalizedLocationName(
        panchayat.panchayatName,
        panchayat.panchayatNameTe,
        selectedLanguage
      )
    : null;

  return (
    <nav
      aria-label="Location hierarchy breadcrumb"
      className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm"
    >
      <Link
        to="/public"
        className="inline-flex items-center gap-1 font-semibold text-[#166534] hover:underline"
      >
        <MapPin className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
        <span>{stateLabel}</span>
      </Link>

      {districtLabel && (
        <>
          <ChevronRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
          <span
            className={
              mandalLabel ? 'font-medium text-[#64748B]' : 'font-bold text-[#1E293B]'
            }
          >
            {districtLabel}
          </span>
        </>
      )}

      {mandalLabel && (
        <>
          <ChevronRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
          <span
            className={
              panchayatLabel ? 'font-medium text-[#64748B]' : 'font-bold text-[#1E293B]'
            }
          >
            {mandalLabel}
          </span>
        </>
      )}

      {panchayatLabel && (
        <>
          <ChevronRight className="h-4 w-4 text-[#94A3B8]" aria-hidden="true" />
          <span className="font-bold text-[#1E293B]">{panchayatLabel}</span>
        </>
      )}
    </nav>
  );
}

export default LocationBreadcrumb;
