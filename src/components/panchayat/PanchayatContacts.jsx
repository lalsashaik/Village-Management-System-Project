import { Mail, Phone, MapPin, Clock, Building2 } from 'lucide-react';
import { SectionTitle } from '../common/SectionTitle';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

export function PanchayatContacts({
  contacts = [],
  profile,
  panchayatName,
}) {
  const mapEmbedUrl = profile?.mapEmbedUrl || null;
  const { t } = useAutoTranslate();

  return (
    <section
      id="panchayat-contacts"
      className="scroll-mt-24 bg-white/55 py-6 backdrop-blur-xs sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <SectionTitle
          align="left"
          eyebrow={t('Public Directory')}
          title={t('Important Contacts')}
          description={t(
            `Approved public office and helpline information for ${
              panchayatName || 'this Panchayat'
            }.`
          )}
        />

        {contacts.length === 0 && !mapEmbedUrl ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-8 text-center">
            <p className="text-sm font-semibold text-[#1E293B]">
              Public Contacts Not Yet Published
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Authorized public office and emergency contacts will appear here once
              published for this Panchayat.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Contacts Cards */}
            <div
              className={`space-y-4 ${
                mapEmbedUrl ? 'lg:col-span-7' : 'lg:col-span-12'
              }`}
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {contacts.map((contact) => (
                  <article
                    key={contact.contactId}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534]">
                        <Building2 className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-[#1E293B]">
                          {t(contact.name, contact.nameTe)}
                        </h3>
                        {contact.designation && (
                          <p className="text-xs font-medium text-[#166534]">
                            {t(contact.designation, contact.designationTe)}
                          </p>
                        )}
                      </div>
                    </div>

                    <ul className="mt-4 space-y-2 text-xs text-[#1E293B]">
                      {contact.phone && (
                        <li className="flex items-center gap-2">
                          <Phone
                            className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]"
                            aria-hidden="true"
                          />
                          <span>{contact.phone}</span>
                        </li>
                      )}
                      {contact.email && (
                        <li className="flex items-center gap-2">
                          <Mail
                            className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]"
                            aria-hidden="true"
                          />
                          <span className="break-all">{contact.email}</span>
                        </li>
                      )}
                      {contact.address && (
                        <li className="flex items-start gap-2">
                          <MapPin
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F59E0B]"
                            aria-hidden="true"
                          />
                          <span className="whitespace-pre-line">{t(contact.address)}</span>
                        </li>
                      )}
                      {contact.hours && (
                        <li className="flex items-center gap-2">
                          <Clock
                            className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]"
                            aria-hidden="true"
                          />
                          <span>{t(contact.hours)}</span>
                        </li>
                      )}
                    </ul>
                  </article>
                ))}
              </div>
            </div>

            {/* Verified Google Map Embed if configured */}
            {mapEmbedUrl && (
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                  <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-200">
                    <iframe
                      title={`${panchayatName} Location Map`}
                      src={mapEmbedUrl}
                      loading="lazy"
                      referrerPolicy="strict-origin-when-cross-origin"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  </div>
                  <p className="mt-2.5 text-center text-xs text-[#64748B]">
                    {t(panchayatName)} &bull; {t('Panchayat Office Location')}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default PanchayatContacts;
