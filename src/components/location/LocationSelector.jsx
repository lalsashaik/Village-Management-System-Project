import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  BookmarkCheck,
  Info,
} from 'lucide-react';
import { useLocationSelection } from '../../hooks/useLocationSelection';
import { DistrictDropdown } from './DistrictDropdown';
import { MandalDropdown } from './MandalDropdown';
import { PanchayatDropdown } from './PanchayatDropdown';
import { LocationSummary } from './LocationSummary';
import { Button } from '../common/Button';
import { PortalTransitionOverlay } from '../common/PortalTransitionOverlay';
import { FESTIVAL_THEMES } from '../../config/festivalThemes';

export function LocationSelector({
  showSummaryCard = true,
  variant = 'default',
  theme = FESTIVAL_THEMES.classic,
}) {
  const navigate = useNavigate();
  const [isValidating, setIsValidating] = useState(false);
  const [transitionTarget, setTransitionTarget] = useState(null);
  const navTimerRef = useRef(null);

  const {
    districts,
    mandals,
    panchayats,
    selectedDistrictId,
    selectedMandalId,
    selectedPanchayatId,
    selectedDistrict,
    selectedMandal,
    selectedPanchayat,
    isLoadingDistricts,
    isLoadingMandals,
    isLoadingPanchayats,
    error,
    sourceWarning,
    restoredFromStorage,
    canEnterPortal,
    selectDistrict,
    selectMandal,
    selectPanchayat,
    clearSelection,
    confirmAndSaveSelection,
  } = useLocationSelection();

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
    };
  }, []);

  const handleEnterPortal = async () => {
    setIsValidating(true);
    try {
      const check = await confirmAndSaveSelection();
      if (!check.isValid) {
        setIsValidating(false);
        return;
      }

      const targetUrl = `/public/${encodeURIComponent(
        check.district.districtId
      )}/${encodeURIComponent(check.mandal.mandalId)}/${encodeURIComponent(
        check.panchayat.panchayatId
      )}`;

      setTransitionTarget({
        villageName: check.panchayat.panchayatName,
        mandalName: check.mandal.mandalName,
        districtName: check.district.districtName,
      });

      navTimerRef.current = setTimeout(() => {
        navigate(targetUrl);
      }, 450);
    } catch {
      setIsValidating(false);
    }
  };

  const isGateway = variant === 'gateway';

  return (
    <div className="space-y-5">
      <PortalTransitionOverlay
        visible={Boolean(transitionTarget)}
        villageName={transitionTarget?.villageName}
        mandalName={transitionTarget?.mandalName}
        districtName={transitionTarget?.districtName}
      />

      <div
        className={`rounded-3xl border transition-all duration-300 ${
          isGateway
            ? `p-4 backdrop-blur-xl sm:p-6 ${theme?.gatewayCardClass || 'border-white/90 bg-white/88 shadow-2xl shadow-emerald-950/10'}`
            : 'border-[#E2E8F0] bg-white p-5 shadow-sm sm:p-8'
        }`}
      >
        {/* Non-gateway Progress Bar (retained for /public/explore) */}
        {!isGateway && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                  selectedDistrict
                    ? 'bg-emerald-50 text-[#166534]'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {selectedDistrict && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                1. District
              </span>
              <span className="text-[#CBD5E1]">&rarr;</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                  selectedMandal
                    ? 'bg-emerald-50 text-[#166534]'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {selectedMandal && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                2. Mandal
              </span>
              <span className="text-[#CBD5E1]">&rarr;</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                  selectedPanchayat
                    ? 'bg-emerald-50 text-[#166534]'
                    : 'bg-slate-100 text-[#64748B]'
                }`}
              >
                {selectedPanchayat && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                3. Panchayat
              </span>
            </div>
          </div>
        )}

        {/* Saved Selection Quick-Launch Banner */}
        {restoredFromStorage && canEnterPortal && (
          <div className="mb-4 flex flex-col justify-between gap-2.5 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-emerald-50/70 px-3.5 py-2.5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2 text-xs">
              <BookmarkCheck className="h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span className="font-bold text-[#1E293B]">
                {selectedPanchayat?.panchayatName} ({selectedMandal?.mandalName})
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              rightIcon={ArrowRight}
              onClick={handleEnterPortal}
              disabled={isValidating}
              className={theme?.primaryBtnClass || ''}
            >
              Open Saved Portal
            </Button>
          </div>
        )}

        {/* Three Dependent Firebase Dropdowns */}
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3 md:gap-4">
          <DistrictDropdown
            districts={districts}
            value={selectedDistrictId}
            onChange={selectDistrict}
            isLoading={isLoadingDistricts}
          />
          <MandalDropdown
            mandals={mandals}
            selectedDistrict={selectedDistrict}
            value={selectedMandalId}
            onChange={selectMandal}
            isLoading={isLoadingMandals}
          />
          <PanchayatDropdown
            panchayats={panchayats}
            selectedMandal={selectedMandal}
            value={selectedPanchayatId}
            onChange={selectPanchayat}
            isLoading={isLoadingPanchayats}
          />
        </div>

        {/* Error State */}
        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 sm:text-sm"
          >
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {!isGateway && sourceWarning && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
            <span>{sourceWarning}</span>
          </div>
        )}

        {/* Action Row */}
        <div className="mt-4 flex flex-col-reverse items-stretch justify-between gap-2.5 pt-1 sm:flex-row sm:items-center">
          <div>
            {(selectedDistrictId || selectedMandalId || selectedPanchayatId) && (
              <button
                type="button"
                onClick={clearSelection}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#64748B] transition-colors hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset
              </button>
            )}
          </div>

          <Button
            variant="primary"
            size="md"
            rightIcon={ArrowRight}
            disabled={!canEnterPortal || isValidating}
            onClick={handleEnterPortal}
            className={
              canEnterPortal
                ? `shadow-lg transition-transform duration-200 hover:-translate-y-0.5 ${theme?.primaryBtnClass || ''}`
                : ''
            }
          >
            {isValidating ? 'Opening Portal...' : 'Enter Village Portal'}
          </Button>
        </div>
      </div>

      {showSummaryCard &&
        (selectedDistrict || selectedMandal || selectedPanchayat) && (
          <LocationSummary
            district={selectedDistrict}
            mandal={selectedMandal}
            panchayat={selectedPanchayat}
            onChangeLocation={clearSelection}
          />
        )}
    </div>
  );
}

export default LocationSelector;
