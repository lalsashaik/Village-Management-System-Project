import { useCallback, useEffect, useState } from 'react';
import { equalTo, orderByChild, query, ref } from 'firebase/database';
import { database } from '../config/firebase';
import { useRealtimeSync } from './useRealtimeSync';
import {
  getPanchayatHomepagePackage,
  toFriendlyPortalError,
} from '../services/panchayatPortalService';

/**
 * Loads validated Panchayat location context and dynamic Firebase portal data
 * for `/public/portal/:districtId/:mandalId/:panchayatId`, and keeps it synced in real time.
 */
export function usePanchayatPortal(districtId, mandalId, panchayatId) {
  const [state, setState] = useState({
    loading: true,
    error: null,
    isInvalidLocation: false,
    data: null,
  });

  const decodedDistrict = decodeURIComponent(districtId || '');
  const decodedMandal = decodeURIComponent(mandalId || '');
  const decodedPanchayat = decodeURIComponent(panchayatId || '');

  const loadPortal = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setState((prev) => ({
          ...prev,
          loading: true,
          error: null,
          isInvalidLocation: false,
        }));
      }

      try {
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
        if (!silent) {
          setState({
            loading: false,
            error: toFriendlyPortalError(err),
            isInvalidLocation: false,
            data: null,
          });
        }
      }
    },
    [decodedDistrict, decodedMandal, decodedPanchayat]
  );

  useEffect(() => {
    loadPortal({ silent: false });
  }, [loadPortal]);

  useRealtimeSync(
    () => [
      ref(database, 'vms/webManagement'),
      ref(database, 'vms/administration'),
      ref(database, 'admin-data/cheif-roles'),
      query(ref(database, 'vms/notifications'), orderByChild('visibility'), equalTo('public')),
      query(ref(database, 'vms/newsEvents'), orderByChild('visibility'), equalTo('public')),
      decodedPanchayat
        ? query(
            ref(database, `vms/panchayatGallery/${decodedPanchayat}`),
            orderByChild('status'),
            equalTo('published')
          )
        : null,
      decodedPanchayat
        ? query(
            ref(database, `vms/publicContacts/${decodedPanchayat}`),
            orderByChild('visibility'),
            equalTo('public')
          )
        : null,
    ],
    () => loadPortal({ silent: true }),
    [decodedDistrict, decodedMandal, decodedPanchayat],
    { enabled: Boolean(decodedDistrict && decodedMandal && decodedPanchayat) }
  );

  return {
    ...state,
    reload: loadPortal,
  };
}

export default usePanchayatPortal;
