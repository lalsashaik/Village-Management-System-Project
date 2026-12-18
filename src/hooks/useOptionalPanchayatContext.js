import { useEffect, useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import {
  getPanchayatLocationContext,
  getPanchayatProfile,
  getPublicContacts,
} from '../services/panchayatPortalService';

/**
 * Resolves Panchayat context when a page is rendered under
 * `/public/portal/:districtId/:mandalId/:panchayatId/*`.
 * Reuses persistent PanchayatPortalLayout Outlet context when present
 * so navigating between subpages never reloads header or location data.
 */
export function useOptionalPanchayatContext() {
  const outletCtx = useOutletContext();
  const { districtId, mandalId, panchayatId } = useParams();
  const insidePortalLayout = Boolean(outletCtx?.data);
  const hasRouteContext = Boolean(districtId && mandalId && panchayatId);

  const [state, setState] = useState({
    hasRouteContext,
    insidePortalLayout,
    loading: !insidePortalLayout && hasRouteContext,
    error: null,
    district: null,
    mandal: null,
    panchayat: null,
    profile: null,
    contacts: [],
    portalBaseUrl: hasRouteContext
      ? `/public/portal/${encodeURIComponent(districtId)}/${encodeURIComponent(
          mandalId
        )}/${encodeURIComponent(panchayatId)}`
      : null,
  });

  useEffect(() => {
    if (insidePortalLayout || !hasRouteContext) {
      return undefined;
    }

    let isMounted = true;

    async function load() {
      const decodedD = decodeURIComponent(districtId);
      const decodedM = decodeURIComponent(mandalId);
      const decodedP = decodeURIComponent(panchayatId);

      try {
        const ctx = await getPanchayatLocationContext(decodedD, decodedM, decodedP);
        if (!isMounted) return;

        if (!ctx.isValid) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: ctx.error || 'Invalid Panchayat location context.',
          }));
          return;
        }

        const contextArgs = {
          districtId: ctx.district.districtId,
          mandalId: ctx.mandal.mandalId,
          panchayat: ctx.panchayat,
          mappedVillages: ctx.mappedVillages,
        };

        const [profile, contacts] = await Promise.all([
          getPanchayatProfile(decodedP, contextArgs),
          getPublicContacts(decodedP, contextArgs),
        ]);

        if (!isMounted) return;
        setState({
          hasRouteContext: true,
          insidePortalLayout: false,
          loading: false,
          error: null,
          district: ctx.district,
          mandal: ctx.mandal,
          panchayat: ctx.panchayat,
          profile,
          contacts,
          portalBaseUrl: `/public/portal/${encodeURIComponent(
            districtId
          )}/${encodeURIComponent(mandalId)}/${encodeURIComponent(panchayatId)}`,
        });
      } catch {
        if (!isMounted) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: 'Unable to load Panchayat context right now.',
        }));
      }
    }

    load();
    return () => {
      isMounted = false;
    };
  }, [insidePortalLayout, hasRouteContext, districtId, mandalId, panchayatId]);

  if (insidePortalLayout) {
    return {
      hasRouteContext: true,
      insidePortalLayout: true,
      loading: false,
      error: null,
      district: outletCtx.district,
      mandal: outletCtx.mandal,
      panchayat: outletCtx.panchayat,
      profile: outletCtx.data.profile,
      contacts: outletCtx.data.contacts || [],
      portalBaseUrl: outletCtx.portalBaseUrl,
    };
  }

  return state;
}

export default useOptionalPanchayatContext;
