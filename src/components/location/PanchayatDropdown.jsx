import { useMemo } from 'react';
import { SearchableDropdown } from './SearchableDropdown';
import { useLanguage } from '../../context/LanguageContext';
import { getLocalizedLocationName } from '../../services/locationService';

export function PanchayatDropdown({
  panchayats = [],
  selectedMandal,
  value,
  onChange,
  isLoading = false,
}) {
  const { selectedLanguage } = useLanguage();
  const isDisabled = !selectedMandal;

  const options = useMemo(
    () =>
      panchayats.map((p) => ({
        id: p.panchayatId,
        label: getLocalizedLocationName(
          p.panchayatName,
          p.panchayatNameTe,
          selectedLanguage
        ),
        secondaryLabel:
          selectedLanguage === 'te' && p.panchayatNameTe
            ? p.panchayatName
            : p.panchayatNameTe || null,
        meta: p.panchayatCode ? `Code ${p.panchayatCode}` : null,
      })),
    [panchayats, selectedLanguage]
  );

  const emptyMsg = selectedMandal
    ? `No active Gram Panchayats imported yet for ${selectedMandal.mandalName} Mandal.`
    : 'Select a Mandal first.';

  return (
    <SearchableDropdown
      id="gate-panchayat"
      label="Panchayat"
      stepNumber={3}
      options={options}
      value={value}
      onChange={onChange}
      isLoading={isLoading}
      disabled={isDisabled}
      placeholder={
        isDisabled
          ? 'Select Panchayat'
          : isLoading
          ? 'Loading panchayats...'
          : 'Select Panchayat'
      }
      searchPlaceholder="Search panchayat..."
      emptyMessage={emptyMsg}
      noResultsMessage="No panchayat matched your search."
    />
  );
}

export default PanchayatDropdown;
