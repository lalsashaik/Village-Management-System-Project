import { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { database } from '../config/firebase';
import { resolveFestivalTheme } from '../config/festivalThemes';
import { selectWinningPopupBanner } from '../config/popupPolicy';

/**
 * Live-subscribes to Super Admin `siteAppearance` festival theme AND scoped `popupBanner`
 * notices across the hierarchy:
 * - Resolves single winning Popup Banner obeying priority & expiry:
 *   Compulsory (State -> District -> Mandal -> Village) overrides Optional (State -> District -> Mandal -> Village).
 */
export function useSiteAppearance(scope = {}) {
  const districtId = scope?.districtId || '';
  const mandalId = scope?.mandalId || '';
  const panchayatId = scope?.panchayatId || scope?.villageId || '';

  const [rawCascade, setRawCascade] = useState({
    state: null,
    district: null,
    mandal: null,
    village: null,
  });

  const [popupCascade, setPopupCascade] = useState({
    state: null,
    district: null,
    mandal: null,
    village: null,
  });

  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNowTick(Date.now());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsubs = [];

    unsubs.push(
      onValue(
        ref(database, 'vms/webManagement/state/siteAppearance'),
        (snap) => {
          setRawCascade((prev) => ({ ...prev, state: snap.exists() ? snap.val() : null }));
        },
        () => {}
      )
    );
    unsubs.push(
      onValue(
        ref(database, 'vms/webManagement/state/popupBanner'),
        (snap) => {
          setPopupCascade((prev) => ({ ...prev, state: snap.exists() ? snap.val() : null }));
        },
        () => {}
      )
    );

    if (districtId) {
      unsubs.push(
        onValue(
          ref(database, `vms/webManagement/districts/${districtId}/siteAppearance`),
          (snap) => {
            setRawCascade((prev) => ({ ...prev, district: snap.exists() ? snap.val() : null }));
          },
          () => {}
        )
      );
      unsubs.push(
        onValue(
          ref(database, `vms/webManagement/districts/${districtId}/popupBanner`),
          (snap) => {
            setPopupCascade((prev) => ({ ...prev, district: snap.exists() ? snap.val() : null }));
          },
          () => {}
        )
      );
    }

    if (districtId && mandalId) {
      unsubs.push(
        onValue(
          ref(database, `vms/webManagement/mandals/${districtId}__${mandalId}/siteAppearance`),
          (snap) => {
            setRawCascade((prev) => ({ ...prev, mandal: snap.exists() ? snap.val() : null }));
          },
          () => {}
        )
      );
      unsubs.push(
        onValue(
          ref(database, `vms/webManagement/mandals/${districtId}__${mandalId}/popupBanner`),
          (snap) => {
            setPopupCascade((prev) => ({ ...prev, mandal: snap.exists() ? snap.val() : null }));
          },
          () => {}
        )
      );
    }

    if (panchayatId) {
      unsubs.push(
        onValue(
          ref(database, `vms/webManagement/villages/${panchayatId}/siteAppearance`),
          (snap) => {
            setRawCascade((prev) => ({ ...prev, village: snap.exists() ? snap.val() : null }));
          },
          () => {}
        )
      );
      unsubs.push(
        onValue(
          ref(database, `vms/webManagement/villages/${panchayatId}/popupBanner`),
          (snap) => {
            setPopupCascade((prev) => ({ ...prev, village: snap.exists() ? snap.val() : null }));
          },
          () => {}
        )
      );
    }

    return () => {
      unsubs.forEach((u) => {
        try {
          u?.();
        } catch {
          // Ignore unsubscribe errors
        }
      });
    };
  }, [districtId, mandalId, panchayatId]);

  const activeAppearance =
    rawCascade.village || rawCascade.mandal || rawCascade.district || rawCascade.state || null;
  const theme = resolveFestivalTheme(activeAppearance);

  const popupBanner = selectWinningPopupBanner(popupCascade, {
    includeLocalScopes: Boolean(panchayatId),
    nowMs: nowTick,
  });

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    const p = theme.primaryHex || '#166534';
    const s = theme.secondaryHex || '#14532D';
    const a = theme.accentHex || '#F59E0B';
    root.style.setProperty('--vms-primary', p);
    root.style.setProperty('--vms-secondary', s);
    root.style.setProperty('--vms-accent', a);
    root.style.setProperty('--color-primary', p);
    root.style.setProperty('--color-secondary', s);
    root.style.setProperty('--color-accent', a);
    root.dataset.festivalTheme = theme.key;
    return undefined;
  }, [theme.key, theme.primaryHex, theme.secondaryHex, theme.accentHex]);

  return { theme, siteAppearance: activeAppearance, popupBanner };
}

export default useSiteAppearance;
