import { Landmark, Building2, Vote } from 'lucide-react';
import { Reveal } from '../common/Reveal';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

/**
 * About Panchayat Section:
 * Narrative overview, custom About Page highlights, Associated Revenue Villages,
 * and Assembly / Parliamentary Constituency mappings.
 */
export function PanchayatOverview({
  panchayat,
  profile,
  mappedVillages = [],
  assemblyConstituencies = [],
  parliamentaryConstituencies = [],
}) {
  const { t } = useAutoTranslate();

  const panchayatName = t(
    profile?.name || panchayat?.panchayatName,
    profile?.nameTe || panchayat?.panchayatNameTe
  );
  const aboutOverride = profile?.aboutPageOverride || null;

  const headingText = aboutOverride?.title
    ? t(aboutOverride.title, aboutOverride.titleTe)
    : t('About Panchayat');

  const subtitleText = t(
    aboutOverride?.subtitle ||
      profile?.description ||
      `Local profile, revenue villages, and constituency information for ${panchayatName} Gram Panchayat.`,
    aboutOverride?.subtitleTe || profile?.descriptionTe
  );

  return (
    <section
      id="panchayat-overview"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-white/55 py-6 backdrop-blur-xs sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] space-y-5 px-3 sm:px-5 lg:px-6">
        <div>
          <h2 className="text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
            {headingText}
          </h2>
          {subtitleText && (
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-[#64748B] sm:text-base">
              {subtitleText}
            </p>
          )}
        </div>

        {(aboutOverride?.content || aboutOverride?.highlights) && (
          <div className="space-y-2 rounded-2xl border border-emerald-200 bg-white p-5 shadow-2xs">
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

        {/* Mapped Revenue Villages & Constituencies */}
        {(mappedVillages.length > 0 ||
          assemblyConstituencies.length > 0 ||
          parliamentaryConstituencies.length > 0) && (
          <Reveal>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {mappedVillages.length > 0 && (
                <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E293B]">
                    <Building2 className="h-4 w-4 text-[#166534]" aria-hidden="true" />
                    <span>
                      {t('Associated Revenue Villages')} ({mappedVillages.length})
                    </span>
                  </h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {mappedVillages.map((v) => (
                      <li
                        key={v.villageId}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E293B]"
                      >
                        <Landmark className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                        <span>{t(v.villageName, v.villageNameTe)}</span>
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
                    <span>{t('Constituency Information')}</span>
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
                                  ? `${t(ac.constituencyName, ac.constituencyNameTe)} (#${
                                      ac.constituencyCode
                                    })`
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
          </Reveal>
        )}
      </div>
    </section>
  );
}

export default PanchayatOverview;
