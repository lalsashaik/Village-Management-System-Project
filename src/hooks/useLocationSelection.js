import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  getDistricts,
  getMandalsByDistrict,
  getPanchayatsByMandal,
  validateLocationHierarchy,
} from '../services/locationService';

const STORAGE_KEY = 'vms_ap_selected_location_v1';

export function readSavedLocation() {
  try {
    // Wipe legacy persistent localStorage entry so closing the browser never restores old portals
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.districtId && parsed?.mandalId && parsed?.panchayatId) {
      return {
        districtId: String(parsed.districtId),
        mandalId: String(parsed.mandalId),
        panchayatId: String(parsed.panchayatId),
      };
    }
  } catch {
    // Ignore malformed sessionStorage entries
  }
  return null;
}

function saveLocationToStorage(districtId, mandalId, panchayatId) {
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ districtId, mandalId, panchayatId })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearSavedLocationStorage() {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Manages asynchronous Firebase-backed District -> Mandal -> Panchayat selection,
 * loading/error states, and active-session restoration (cleared when browser closes).
 */
export function useLocationSelection() {
  const [districts, setDistricts] = useState([]);
  const [mandals, setMandals] = useState([]);
  const [panchayats, setPanchayats] = useState([]);

  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedMandalId, setSelectedMandalId] = useState('');
  const [selectedPanchayatId, setSelectedPanchayatId] = useState('');

  const [isLoadingDistricts, setIsLoadingDistricts] = useState(true);
  const [isLoadingMandals, setIsLoadingMandals] = useState(false);
  const [isLoadingPanchayats, setIsLoadingPanchayats] = useState(false);

  const [error, setError] = useState(null);
  const [sourceMode, setSourceMode] = useState('normalized-rtdb');
  const [sourceWarning, setSourceWarning] = useState(null);
  const [restoredFromStorage, setRestoredFromStorage] = useState(false);

  // Initial load: fetch active districts + restore & validate remembered selection
  useEffect(() => {
    let isMounted = true;

    async function initialize() {
      setIsLoadingDistricts(true);
      setError(null);

      try {
        const distRes = await getDistricts();
        if (!isMounted) return;

        setDistricts(distRes.items);
        setSourceMode(distRes.sourceMode);
        setSourceWarning(distRes.warning || null);

        const saved = readSavedLocation();
        if (saved) {
          const check = await validateLocationHierarchy(
            saved.districtId,
            saved.mandalId,
            saved.panchayatId
          );
          if (!isMounted) return;

          if (check.isValid) {
            const [mndRes, panRes] = await Promise.all([
              getMandalsByDistrict(saved.districtId),
              getPanchayatsByMandal(saved.districtId, saved.mandalId),
            ]);
            if (!isMounted) return;

            setMandals(mndRes.items);
            setPanchayats(panRes.items);
            setSelectedDistrictId(saved.districtId);
            setSelectedMandalId(saved.mandalId);
            setSelectedPanchayatId(saved.panchayatId);
            setRestoredFromStorage(true);
          } else {
            // Clear invalid/inactive remembered selection automatically
            clearSavedLocationStorage();
          }
        }
      } catch (err) {
        if (!isMounted) return;
        setError(
          err?.message ||
            'Failed to load Andhra Pradesh districts from Firebase Realtime Database.'
        );
      } finally {
        if (isMounted) {
          setIsLoadingDistricts(false);
        }
      }
    }

    initialize();
    return () => {
      isMounted = false;
    };
  }, []);

  const selectDistrict = useCallback(async (districtId) => {
    setSelectedDistrictId(districtId || '');
    setSelectedMandalId('');
    setSelectedPanchayatId('');
    setMandals([]);
    setPanchayats([]);
    setRestoredFromStorage(false);
    setError(null);

    if (!districtId) return;

    setIsLoadingMandals(true);
    try {
      const mndRes = await getMandalsByDistrict(districtId);
      setMandals(mndRes.items);
    } catch (err) {
      setError(err?.message || 'Failed to load mandals for selected district.');
    } finally {
      setIsLoadingMandals(false);
    }
  }, []);

  const selectMandal = useCallback(
    async (mandalId) => {
      setSelectedMandalId(mandalId || '');
      setSelectedPanchayatId('');
      setPanchayats([]);
      setRestoredFromStorage(false);
      setError(null);

      if (!mandalId || !selectedDistrictId) return;

      setIsLoadingPanchayats(true);
      try {
        const panRes = await getPanchayatsByMandal(selectedDistrictId, mandalId);
        setPanchayats(panRes.items);
      } catch (err) {
        setError(err?.message || 'Failed to load panchayats for selected mandal.');
      } finally {
        setIsLoadingPanchayats(false);
      }
    },
    [selectedDistrictId]
  );

  const selectPanchayat = useCallback((panchayatId) => {
    setSelectedPanchayatId(panchayatId || '');
    setRestoredFromStorage(false);
    setError(null);
  }, []);

  const clearSelection = useCallback(() => {
    setSelectedDistrictId('');
    setSelectedMandalId('');
    setSelectedPanchayatId('');
    setMandals([]);
    setPanchayats([]);
    setRestoredFromStorage(false);
    setError(null);
    clearSavedLocationStorage();
  }, []);

  const selectedDistrict = useMemo(
    () => districts.find((d) => d.districtId === selectedDistrictId) || null,
    [districts, selectedDistrictId]
  );

  const selectedMandal = useMemo(
    () => mandals.find((m) => m.mandalId === selectedMandalId) || null,
    [mandals, selectedMandalId]
  );

  const selectedPanchayat = useMemo(
    () => panchayats.find((p) => p.panchayatId === selectedPanchayatId) || null,
    [panchayats, selectedPanchayatId]
  );

  const canEnterPortal = Boolean(
    selectedDistrict && selectedMandal && selectedPanchayat
  );

  const confirmAndSaveSelection = useCallback(async () => {
    const check = await validateLocationHierarchy(
      selectedDistrictId,
      selectedMandalId,
      selectedPanchayatId
    );
    if (!check.isValid) {
      setError(check.error);
      return check;
    }
    saveLocationToStorage(
      selectedDistrictId,
      selectedMandalId,
      selectedPanchayatId
    );
    setError(null);
    return check;
  }, [selectedDistrictId, selectedMandalId, selectedPanchayatId]);

  return {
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
    sourceMode,
    sourceWarning,
    restoredFromStorage,
    canEnterPortal,
    selectDistrict,
    selectMandal,
    selectPanchayat,
    clearSelection,
    confirmAndSaveSelection,
  };
}

export default useLocationSelection;
