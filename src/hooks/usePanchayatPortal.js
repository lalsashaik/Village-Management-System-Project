import { useCallback, useEffect, useState } from 'react';
import {
  getPanchayatHomepagePackage,
  toFriendlyPortalError,
} from '../services/panchayatPortalService';

/**
 * Loads validated Panchayat location context and dynamic Firebase portal data
 * for `/public/portal/:districtId/:mandalId/:panchayatId`.
 */
export function usePanchayatPortal(districtId, mandalId, panchayatId) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    isInvalidLocation: false,
    data: null,
  });

  const loadPortal = useCallback(async () => {
    setState((prev) => ({
      ...prev,
      loading: true,
      error: null,
      isInvalidLocation: false,
    }));

    try {
      const decodedDistrict = decodeURIComponent(districtId || '');
      const decodedMandal = decodeURIComponent(mandalId || '');
      const decodedPanchayat = decodeURIComponent(panchayatId || '');

      const pkg = await getPanchayatHomepagePackage(
        decodedDistrict,
        decodedMandal,
        decodedPanchayat
      );

      if (!pkg.isValid) {
        setState({
          loading: false,
          error: pkg.error || 'The selected Panchayat could not be verified.',
          isInvalidLocation: true,
          data: null,
        });
        return;
      }

      setState({
        loading: false,
        error: null,
        isInvalidLocation: false,
        data: pkg,
      });
    } catch (err) {
      setState({
        loading: false,
        error: toFriendlyPortalError(err),
        isInvalidLocation: false,
        data: null,
      });
    }
  }, [districtId, mandalId, panchayatId]);

  useEffect(() => {
    loadPortal();
  }, [loadPortal]);

  return {
    ...state,
    reload: loadPortal,
  };
}

export default usePanchayatPortal;
