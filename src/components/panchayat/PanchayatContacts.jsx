import { useState } from 'react';
import {
  Building2,
  Check,
  Clock,
  Compass,
  Copy,
  ExternalLink,
  Hash,
  Landmark,
  Mail,
  MailCheck,
  MapPin,
  Phone,
} from 'lucide-react';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

function buildExternalMapsLink(rawEmbedUrl, fallbackQuery) {
  const url = String(rawEmbedUrl || '').trim();
  const placeNameMatch = url.match(/!2s([^!]+)/);
  const decodedPlace = placeNameMatch
    ? decodeURIComponent(placeNameMatch[1].replace(/\+/g, ' '))
    : null;

  const qParam = url.match(/[?&](?:q|query)=([^&]+)/)?.[1];
  const decodedQuery = qParam
    ? decodeURIComponent(qParam.replace(/\+/g, ' '))
    : decodedPlace
      ? `${decodedPlace}${fallbackQuery ? `, ${fallbackQuery}` : ''}`
      : fallbackQuery;

  if (decodedQuery) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(decodedQuery)}`;
  }
  return url || null;
}

/**
 * Compact Executive "Panchayat Overview & Contact" Section:
 * - Left column: Sleek Emerald Identity Header + 2-col metadata/contact grid (including Phone & Email) + Address strip
 * - Right column: Exact Google Maps `pb=` embed (native pin + place label on map) + clean "View in Maps" button
 */
export function PanchayatContacts({
  contacts = [],
  profile,
  district,
  mandal,
  panchayat,
  revenueDivision,
  panchayatName,
}) {
  const { t } = useAutoTranslate();
  const [copiedKey, setCopiedKey] = useState(null);

  const rawMapUrl = profile?.mapEmbedUrl ? String(profile.mapEmbedUrl).trim() : '';

  const resolvedPanchayatName =
    panchayatName ||
    t(profile?.name || panchayat?.panchayatName, profile?.nameTe || panchayat?.panchayatNameTe);
  const districtName = t(district?.districtName, district?.districtNameTe);
  const mandalName = t(mandal?.mandalName, mandal?.mandalNameTe);
  const revDivName = revenueDivision?.revenueDivisionName
    ? t(revenueDivision.revenueDivisionName, revenueDivision.revenueDivisionNameTe)
    : null;

  const primaryOffice = contacts[0] || null;
  const extraContacts = contacts.slice(1);

  const resolvedAddress =
    (profile?.address ? t(profile.address, profile.addressTe) : '') ||
    (primaryOffice?.address ? t(primaryOffice.address) : '');
  const resolvedPhone = profile?.helpdeskPhone || primaryOffice?.phone || '';
  const resolvedEmail = profile?.supportEmail || primaryOffice?.email || '';
  const resolvedHours = profile?.operationHours || primaryOffice?.hours || '';
  const resolvedType = t(profile?.panchayatType || 'Gram Panchayat');

  const fallbackQuery = [resolvedPanchayatName, mandalName, districtName, 'Andhra Pradesh']
    .filter(Boolean)
    .join(', ');

  const externalMapsUrl = buildExternalMapsLink(rawMapUrl, fallbackQuery);

  const handleCopy = (key, text) => {
    if (!text || !navigator?.clipboard) return;
    navigator.clipboard.writeText(String(text)).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    });
  };

  const compactGridItems = [
    { key: 'district', label: t('District'), value: districtName, icon: MapPin },
    { key: 'mandal', label: t('Mandal'), value: mandalName, icon: Compass },
    revDivName && {
      key: 'revDiv',
      label: t('Revenue Division'),
      value: revDivName,
      icon: Building2,
    },
    profile?.panchayatCode && {
      key: 'secCode',
      label: t('Secretariat Code'),
      value: profile.panchayatCode,
      icon: Hash,
      mono: true,
      copyable: true,
    },
    profile?.postalCode && {
      key: 'pin',
      label: t('Postal Code'),
      value: profile.postalCode,
      icon: MailCheck,
      mono: true,
      copyable: true,
    },
    resolvedHours && {
      key: 'hours',
      label: t('Office Hours'),
      value: t(resolvedHours),
      icon: Clock,
    },
    {
      key: 'phone',
      label: t('Contact Number'),
      value: resolvedPhone || t('Not published yet'),
      icon: Phone,
      href: resolvedPhone ? `tel:${resolvedPhone}` : null,
      copyable: Boolean(resolvedPhone),
    },
    {
      key: 'email',
      label: t('Official Mail ID'),
      value: resolvedEmail || t('Not published yet'),
      icon: Mail,
      href: resolvedEmail ? `mailto:${resolvedEmail}` : null,
      copyable: Boolean(resolvedEmail),
      breakAll: true,
    },
  ].filter(
    (item) => item && item.value !== null && item.value !== undefined && String(item.value).trim() !== ''
  );

  return (
    <section
      id="panchayat-contacts"
      className="scroll-mt-24 bg-white/60 py-5 backdrop-blur-xs sm:py-6"
    >
      <div className="mx-auto max-w-[1440px] space-y-4 px-3 sm:px-5 lg:px-6">
        {/* Compact Section Heading */}
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-7 w-1.5 shrink-0 rounded-full bg-gradient-to-b from-[#14532D] to-[#F59E0B]"
          />
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#1E293B] sm:text-2xl">
              {t('Panchayat Overview')}
            </h2>
            <p className="text-xs text-[#64748B] sm:text-sm">
              {t(`Administrative overview, office contacts & location for ${resolvedPanchayatName}.`)}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* LEFT: Compact Executive Overview & Contact Card */}
          <div className={rawMapUrl ? 'space-y-3 lg:col-span-6' : 'space-y-3 lg:col-span-12'}>
            <div className="flex h-full flex-col justify-between overflow-hidden rounded-2xl border border-emerald-900/15 bg-white shadow-sm">
              <div>
                {/* Sleek Gradient Header Banner */}
                <div className="relative overflow-hidden bg-gradient-to-r from-[#14532D] via-[#166534] to-[#0F766E] px-4 py-3 text-white sm:px-5">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#F59E0B]/20 blur-xl"
                  />
                  <div className="relative flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#FCD34D] ring-1 ring-white/25">
                        <Landmark className="h-4.5 w-4.5" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-sm font-extrabold leading-tight tracking-tight sm:text-base">
                          {resolvedPanchayatName}
                        </h3>
                        <p className="text-[11px] font-medium text-emerald-100/90">
                          {resolvedType} &bull; {mandalName}
                        </p>
                      </div>
                    </div>

                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#FCD34D] ring-1 ring-white/20">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#FCD34D]" />
                      <span>{t('Office & Contact')}</span>
                    </span>
                  </div>
                </div>

                {/* Compact 2-Column Stacked Details & Contacts */}
                <dl className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
                  {compactGridItems.map((item) => {
                    const IconComp = item.icon;
                    const isCopied = copiedKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="group flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/80 px-3 py-2 transition-colors hover:border-[#166534]/35 hover:bg-emerald-50/40"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#166534] shadow-2xs ring-1 ring-emerald-900/10 transition-colors group-hover:bg-[#166534] group-hover:text-white">
                            <IconComp className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <dt className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                              {item.label}
                            </dt>
                            <dd className={item.breakAll ? 'break-all' : 'truncate'}>
                              {item.href ? (
                                <a
                                  href={item.href}
                                  className={`text-xs font-bold text-[#166534] hover:underline sm:text-[13px] ${
                                    item.breakAll ? 'break-all' : ''
                                  }`}
                                >
                                  {item.value}
                                </a>
                              ) : (
                                <span
                                  className={`text-xs font-bold text-[#1E293B] sm:text-[13px] ${
                                    item.mono ? 'font-mono tracking-wide text-[#14532D]' : ''
                                  }`}
                                >
                                  {item.value}
                                </span>
                              )}
                            </dd>
                          </div>
                        </div>

                        {item.copyable && (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.key, item.value)}
                            title={isCopied ? 'Copied!' : 'Copy'}
                            aria-label={`Copy ${item.label}`}
                            className="shrink-0 rounded-md p-1 text-[#94A3B8] transition-colors hover:bg-emerald-100 hover:text-[#166534] cursor-pointer"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </dl>
              </div>

              {/* Compact Full-Width Office Address Footer Inside Stack */}
              {resolvedAddress && (
                <div className="mx-4 mb-4 flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-[#166534]">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                        {t('Office Address')}
                      </p>
                      <p className="mt-0.5 text-xs font-semibold leading-snug text-[#1E293B] sm:text-[13px]">
                        {resolvedAddress.replace(/\n+/g, ', ')}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('address', resolvedAddress)}
                    title={copiedKey === 'address' ? 'Copied!' : 'Copy address'}
                    aria-label="Copy Office Address"
                    className="mt-0.5 shrink-0 rounded-md p-1 text-[#94A3B8] transition-colors hover:bg-emerald-100 hover:text-[#166534] cursor-pointer"
                  >
                    {copiedKey === 'address' ? (
                      <Check className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Extra Directory Contacts if configured */}
            {extraContacts.length > 0 && (
              <div className="space-y-2.5">
                {extraContacts.map((contact) => (
                  <article
                    key={contact.contactId}
                    className="flex flex-col gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-[#166534]">
                        <Building2 className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-[#1E293B] sm:text-sm">
                          {t(contact.name, contact.nameTe)}
                        </h3>
                        {contact.designation && (
                          <p className="text-[11px] font-medium text-[#166534]">
                            {t(contact.designation, contact.designationTe)}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-[#475569]">
                      {contact.phone && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                          {contact.phone}
                        </span>
                      )}
                      {contact.email && (
                        <span className="inline-flex items-center gap-1">
                          <Mail className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                          {contact.email}
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Exact Native Google Maps Embed (Pin + Label Inside Map) + View in Maps Button Only */}
          {rawMapUrl && (
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] overflow-hidden rounded-2xl border border-emerald-900/15 bg-slate-100 shadow-sm lg:min-h-[300px]">
                <iframe
                  title={`${resolvedPanchayatName} Location Map`}
                  src={rawMapUrl}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allowFullScreen
                  className="h-full min-h-[280px] w-full border-0 lg:min-h-[300px]"
                />

                {externalMapsUrl && (
                  <a
                    href={externalMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-[#14532D] px-3.5 py-1.5 text-xs font-bold text-white shadow-lg transition-all hover:scale-[1.03] hover:bg-[#166534]"
                  >
                    <span>{t('View in Maps')}</span>
                    <ExternalLink className="h-3.5 w-3.5 text-[#FCD34D]" aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default PanchayatContacts;
