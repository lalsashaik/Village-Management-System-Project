import { useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { X, Building2 } from 'lucide-react';
import { PanchayatHero } from '../../components/panchayat/PanchayatHero';
import { PanchayatQuickAccess } from '../../components/panchayat/PanchayatQuickAccess';
import { PanchayatGallery } from '../../components/panchayat/PanchayatGallery';
import { PanchayatOverview } from '../../components/panchayat/PanchayatOverview';
import { PanchayatNotifications } from '../../components/panchayat/PanchayatNotifications';
import { PanchayatContacts } from '../../components/panchayat/PanchayatContacts';
import { Button } from '../../components/common/Button';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

export function PanchayatPortalPage() {
  const { data, portalBaseUrl, openUpcomingModal } = useOutletContext();
  const [facilitiesModalOpen, setFacilitiesModalOpen] = useState(false);
  const { t } = useAutoTranslate();

  const {
    locationContext,
    profile,
    gallery,
    villageGallery = [],
    notifications,
    contacts,
    facilities,
    webPages,
  } = data;

  const {
    district,
    mandal,
    panchayat,
    revenueDivision,
    mappedVillages,
    assemblyConstituencies,
    parliamentaryConstituencies,
  } = locationContext;

  const panchayatTitle = t(
    profile?.name || panchayat?.panchayatName,
    profile?.nameTe || panchayat?.panchayatNameTe
  );

  return (
    <>
      {/* 1. Split Hero: Left Image Carousel (Carousel + Village Gallery) + Right AP Logo Welcome & Overview + Scrolling Ticker */}
      <PanchayatHero
        district={district}
        mandal={mandal}
        panchayat={panchayat}
        profile={profile}
        gallery={gallery}
        notifications={notifications}
        portalBaseUrl={portalBaseUrl}
      />

      {/* 2. Directly Below Scrolling Message: Latest Notifications & Updates */}
      <PanchayatNotifications
        notifications={notifications}
        panchayatName={panchayatTitle}
      />

      {/* 3. Quick Access Citizen Services & Facilities */}
      <PanchayatQuickAccess
        facilities={facilities}
        portalBaseUrl={portalBaseUrl}
        onSelectComingSoon={(title, customMsg) =>
          openUpcomingModal?.({
            title: t(title),
            message:
              customMsg ||
              t(`The "${title}" section will be available in upcoming milestones.`),
          })
        }
        onOpenFacilities={() => setFacilitiesModalOpen(true)}
      />

      {/* 4. Dedicated Village Photo Gallery (strictly Village Gallery photos, never Carousel-only slides) */}
      <PanchayatGallery
        images={villageGallery}
        panchayatName={panchayatTitle}
      />

      {/* 5. Detailed Panchayat Overview & Constituency Metadata */}
      <PanchayatOverview
        district={district}
        mandal={mandal}
        panchayat={panchayat}
        profile={{
          ...profile,
          aboutPageOverride: webPages?.about || null,
        }}
        revenueDivision={revenueDivision}
        mappedVillages={mappedVillages}
        assemblyConstituencies={assemblyConstituencies}
        parliamentaryConstituencies={parliamentaryConstituencies}
      />

      {/* 6. Important Contacts & Office Map */}
      <PanchayatContacts
        contacts={contacts}
        profile={profile}
        panchayatName={panchayatTitle}
      />

      {/* Published Facilities Modal when facilities exist in RTDB */}
      {facilitiesModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="facilities-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-xl rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#166534]">
                  {t('Published Public Facilities')}
                </span>
                <h3
                  id="facilities-modal-title"
                  className="mt-2 text-lg font-bold text-[#1E293B]"
                >
                  {panchayatTitle} {t('Facilities')}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setFacilitiesModalOpen(false)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                aria-label="Close facilities modal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 max-h-80 space-y-3 overflow-y-auto">
              {facilities.map((fac) => (
                <div
                  key={fac.facilityId}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                >
                  <div className="flex items-center gap-2">
                    <Building2 className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    <h4 className="text-sm font-bold text-[#1E293B]">
                      {t(fac.name, fac.nameTe)}
                    </h4>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-[#1E293B]">
                      {t(fac.category)}
                    </span>
                  </div>
                  {fac.description && (
                    <p className="mt-1.5 text-xs text-[#64748B]">
                      {t(fac.description, fac.descriptionTe)}
                    </p>
                  )}
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setFacilitiesModalOpen(false)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default PanchayatPortalPage;
