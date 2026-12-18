import { useMemo } from 'react';
import { SearchableDropdown } from './SearchableDropdown';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedLocationName } from '../../services/locationService';

export function MandalDropdown({
  mandals = [],
  selectedDistrict,
  value,
  onChange,
  isLoading = false,
}) {
  const { selectedLanguage } = useLanguage();
  const isDisabled = !selectedDistrict;

  const options = useMemo(
    () =>
      mandals.map((m) => ({
        id: m.mandalId,
        label: getLocalizedLocationName(
          m.mandalName,
          m.mandalNameTe,
          selectedLanguage
        ),
        secondaryLabel:
          selectedLanguage === 'te' && m.mandalNameTe
            ? m.mandalName
            : m.mandalNameTe || null,
        meta: null,
      })),
    [mandals, selectedLanguage]
  );

  const emptyMsg = selectedDistrict
    ? `No active mandals imported yet for ${selectedDistrict.districtName}.`
    : 'Select a District first.';

  return (
    <SearchableDropdown
      id="gate-mandal"
      label="Mandal"
      stepNumber={2}
      options={options}
      value={value}
      onChange={onChange}
      isLoading={isLoading}
      disabled={isDisabled}
      placeholder={
        isDisabled
          ? 'Select Mandal'
          : isLoading
          ? 'Loading mandals...'
          : 'Select Mandal'
      }
      searchPlaceholder="Search mandal..."
      emptyMessage={emptyMsg}
      noResultsMessage="No mandal matched your search."
    />
  );
}

export default MandalDropdown;
