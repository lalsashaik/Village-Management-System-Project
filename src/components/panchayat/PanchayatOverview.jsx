import { Landmark, MapPin, Building2, Vote } from 'lucide-react';
import { SectionTitle } from '../common/SectionTitle';
import { Reveal } from '../common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

export function PanchayatOverview({
  district,
  mandal,
  panchayat,
  profile,
  revenueDivision,
  mappedVillages = [],
  assemblyConstituencies = [],
  parliamentaryConstituencies = [],
}) {
  const { t } = useAutoTranslate();

  const panchayatName = t(
    profile?.name || panchayat?.panchayatName,
    profile?.nameTe || panchayat?.panchayatNameTe
  );
  const mandalName = t(mandal?.mandalName, mandal?.mandalNameTe);
  const districtName = t(district?.districtName, district?.districtNameTe);

  const infoFields = [
    { label: t('Gram Panchayat'), value: panchayatName || t('Information not yet available.') },
    { label: t('Panchayat Type'), value: t(profile?.panchayatType || 'Gram Panchayat') },
    {
      label: t('Secretariat Code'),
      value: profile?.panchayatCode || null,
    },
    {
      label: t('Postal Code'),
      value: profile?.postalCode || null,
    },
    { label: t('District'), value: districtName || t('Information not yet available.') },
    { label: t('Mandal'), value: mandalName || t('Information not yet available.') },
    {
      label: t('Revenue Division'),
      value: revenueDivision?.revenueDivisionName
        ? t(revenueDivision.revenueDivisionName, revenueDivision.revenueDivisionNameTe)
        : null,
    },
    {
      label: t('Associated Revenue Villages'),
      value:
        mappedVillages.length > 0
          ? `${mappedVillages.length}`
          : null,
    },
    {
      label: t('Office Address'),
      value: profile?.address ? t(profile.address, profile.addressTe) : null,
    },
  ].filter((field) => field.value !== null && field.value !== '');

  const aboutOverride = profile?.aboutPageOverride || null;

  return (
    <section
      id="panchayat-overview"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-white/55 py-6 backdrop-blur-xs sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <SectionTitle
          align="left"
          eyebrow={t('About Panchayat')}
          title={aboutOverride?.title ? t(aboutOverride.title, aboutOverride.titleTe) : t('Panchayat Overview')}
          description={t(
            aboutOverride?.subtitle ||
              profile?.description ||
              `Administrative profile and verified local details for ${panchayatName} Gram Panchayat.`,
            aboutOverride?.subtitleTe || profile?.descriptionTe
          )}
        />

        {(aboutOverride?.content || aboutOverride?.highlights) && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs space-y-2">
            {aboutOverride.content && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-[#334155]">
                {t(aboutOverride.content, aboutOverride.contentTe)}
              </p>
            )}
            {aboutOverride.highlights && (
              <p className="rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-[#14532D]">
                {t(aboutOverride.highlights)}
              </p>
            )}
          </div>
        )}

        {/* Structured Verified Overview Fields */}
        <Reveal>
        <dl className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {infoFields.map((field) => (
            <div
              key={field.label}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 transition-all duration-200 hover:border-[#166534]/30 hover:bg-white hover:shadow-xs"
            >
              <dt className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                {field.label}
              </dt>
              <dd className="mt-1.5 whitespace-pre-line text-sm font-bold text-[#1E293B]">
                {field.value}
              </dd>
            </div>
          ))}
        </dl>
        </Reveal>

        {/* Mapped Revenue Villages & Constituencies (if available in Firebase) */}
        {(mappedVillages.length > 0 ||
          assemblyConstituencies.length > 0 ||
          parliamentaryConstituencies.length > 0) && (
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {mappedVillages.length > 0 && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
                  <Building2 className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                  <span>{t('Associated Revenue Villages')} ({mappedVillages.length})</span>
                </h3>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {mappedVillages.map((v) => (
                    <li
                      key={v.villageId}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B]"
                    >
                      <Landmark className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                      <span>
                        {t(v.villageName, v.villageNameTe)}
                      </span>
                      <span className="text-[11px] font-normal text-[#64748B]">
                        ({t(v.locationType)})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {(assemblyConstituencies.length > 0 ||
              parliamentaryConstituencies.length > 0) && (
              <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
                  <Vote className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                  <span>Constituency Information</span>
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      {t('Assembly Constituency')}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#1E293B]">
                      {assemblyConstituencies.length > 0
                        ? assemblyConstituencies
                            .map((ac) =>
                              ac.constituencyCode
                                ? `${t(ac.constituencyName, ac.constituencyNameTe)} (#${ac.constituencyCode})`
                                : t(ac.constituencyName, ac.constituencyNameTe)
                            )
                            .join(', ')
                        : t('Information not yet available.')}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                      {t('Parliamentary Constituency')}
                    </p>
                    <p className="mt-1 text-sm font-bold text-[#1E293B]">
                      {parliamentaryConstituencies.length > 0
                        ? parliamentaryConstituencies
                            .map((pc) => t(pc.constituencyName, pc.constituencyNameTe))
                            .join(', ')
                        : t('Information not yet available.')}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {!profile?.hasExtendedProfile && (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 text-xs text-[#64748B]">
            <MapPin className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            <span>
              Additional Panchayat profile details (office address and description) are not yet
              published in Firebase for this Panchayat.
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

export default PanchayatOverview;
