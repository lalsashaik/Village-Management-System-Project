import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useParams } from 'react-router-dom';
import { Mail, Phone, MapPin, Clock, X } from 'lucide-react';
import { Logo } from '../common/Logo';
import { appConfig } from '../../config/appConfig';
import { FOOTER_QUICK_LINKS, FOOTER_PUBLIC_INFO_LINKS } from '../../data/navigationData';
import { readSavedLocation } from '../../hooks/useLocationSelection';
import { FESTIVAL_THEMES } from '../../config/festivalThemes';

export function PublicFooter({ portalBaseUrl = '', theme = FESTIVAL_THEMES.classic }) {
  const [policyModal, setPolicyModal] = useState(null);
  const params = useParams();
  const saved = !portalBaseUrl && !(params.districtId && params.mandalId && params.panchayatId) ? readSavedLocation() : null;
  const resolvedBase =
    portalBaseUrl ||
    (params.districtId && params.mandalId && params.panchayatId
      ? `/public/${encodeURIComponent(params.districtId)}/${encodeURIComponent(
          params.mandalId
        )}/${encodeURIComponent(params.panchayatId)}`
      : saved
        ? `/public/${encodeURIComponent(saved.districtId)}/${encodeURIComponent(
            saved.mandalId
          )}/${encodeURIComponent(saved.panchayatId)}`
        : '');

  const resolveFooterHref = (to) => {
    if (!resolvedBase || !to.startsWith('/public')) return to;
    if (to === '/public') return resolvedBase;
    if (to === '/public/about') return `${resolvedBase}/about-portal`;
    if (to === '/public/departments') return `${resolvedBase}/services?tab=departments`;
    return `${resolvedBase}${to.slice('/public'.length)}`;
  };

  return (
    <footer className={`transition-colors duration-500 ${theme?.footerBgClass || 'bg-[#14532D] text-emerald-50'}`}>
      <div className="mx-auto max-w-[1440px] px-3 py-10 sm:px-5 lg:px-6 lg:py-12">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand Column: Single AP Logo + Mana Ooru */}
          <div className="space-y-4">
            <Logo variant="dark" showTagline />
            <p className="text-sm leading-relaxed text-emerald-100/85">
              A centralized citizen information portal for Andhra Pradesh designed to bring
              village profiles, public facilities, government department links, and local
              updates into one accessible platform.
            </p>
          </div>

          {/* Quick Links (Hidden on mobile < md to keep mobile footer compact) */}
          <div className="hidden md:block">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={resolveFooterHref(link.to)}
                    className="text-sm text-emerald-100/85 transition-colors hover:text-[#FCD34D]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Public Information & Directory Links (Hidden on mobile < md) */}
          <div className="hidden md:block">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Public Services &amp; Info
            </h3>
            <ul className="mt-4 space-y-2.5">
              {FOOTER_PUBLIC_INFO_LINKS.map((link) => (
                <li key={link.label}>
                  <Link
                    to={resolveFooterHref(link.to)}
                    className="text-sm text-emerald-100/85 transition-colors hover:text-[#FCD34D]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Information */}
          <div id="footer-contact">
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Contact Information
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-emerald-100/90">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>{appConfig.contactPlaceholder.address}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>{appConfig.contactPlaceholder.helpline}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span className="break-all">{appConfig.contactPlaceholder.email}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <span>{appConfig.contactPlaceholder.hours}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright & Policies */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-emerald-800/80 pt-6 text-xs text-emerald-100/80 sm:flex-row">
          <div className="flex flex-col items-center gap-1 sm:items-start">
            <p>
              &copy; {appConfig.legal.copyrightYear} {appConfig.brand.title} &ndash;{' '}
              {appConfig.region.stateName}. All rights reserved.
            </p>
            <p className="font-semibold text-[#FCD34D]">
              Developed by LALSA SHAIK
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setPolicyModal('privacy')}
              className="font-medium text-emerald-100 underline-offset-4 hover:text-[#FCD34D] hover:underline cursor-pointer"
            >
              Privacy Policy
            </button>
            <button
              type="button"
              onClick={() => setPolicyModal('terms')}
              className="font-medium text-emerald-100 underline-offset-4 hover:text-[#FCD34D] hover:underline cursor-pointer"
            >
              Terms and Conditions
            </button>
          </div>
        </div>
      </div>

      {/* Accessible Modal for Privacy Policy & Terms */}
      {policyModal &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="policy-modal-title"
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/60 p-4"
          >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 text-[#1E293B] shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 id="policy-modal-title" className="text-lg font-bold text-[#1E293B]">
                  {policyModal === 'privacy' ? 'Privacy Policy' : 'Terms and Conditions'}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#64748B]">
              {policyModal === 'privacy' ? (
                <>
                  <p>
                    This Privacy Policy outlines citizen privacy practices for{' '}
                    <strong className="text-[#1E293B]">
                      {appConfig.brand.title} ({appConfig.region.stateName})
                    </strong>
                    .
                  </p>
                  <p>
                    Public information pages do not require personal citizen login or collect
                    sensitive personal data. Full policy documentation will be finalized and
                    published alongside live interactive services.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    These Terms and Conditions govern public informational usage of{' '}
                    <strong className="text-[#1E293B]">
                      {appConfig.brand.title} ({appConfig.region.stateName})
                    </strong>
                    .
                  </p>
                  <p>
                    {appConfig.legal.disclaimer}
                  </p>
                </>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => setPolicyModal(null)}
                className="rounded-xl bg-[#166534] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#15803D] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </footer>
  );
}

export default PublicFooter;
