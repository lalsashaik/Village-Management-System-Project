import { useMemo } from 'react';
import { SearchableDropdown } from './SearchableDropdown';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedLocationName } from '../../services/locationService';

export function DistrictDropdown({
  districts = [],
  value,
  onChange,
  isLoading = false,
}) {
  const { selectedLanguage } = useLanguage();

  const options = useMemo(
    () =>
      districts.map((d) => {
        const primary = getLocalizedLocationName(
          d.districtName,
          d.districtNameTe,
          selectedLanguage
        );
        return {
          id: d.districtId,
          label: primary,
          secondaryLabel:
            selectedLanguage === 'te' && d.districtNameTe
              ? d.districtName
              : d.districtNameTe || null,
          meta: d.districtCode ? `LGD ${d.districtCode}` : null,
        };
      }),
    [districts, selectedLanguage]
  );

  return (
    <SearchableDropdown
      id="gate-district"
      label="District"
      stepNumber={1}
      options={options}
      value={value}
      onChange={onChange}
      isLoading={isLoading}
      disabled={isLoading && districts.length === 0}
      placeholder={isLoading ? 'Loading districts...' : 'Select District'}
      searchPlaceholder="Search district..."
      emptyMessage="No active districts found in Firebase."
      noResultsMessage="No district matched your search."
    />
  );
}

export default DistrictDropdown;
