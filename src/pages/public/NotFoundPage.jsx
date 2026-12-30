import { AlertCircle, ArrowLeft, Compass, Home } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { appConfig } from '../../config/appConfig';
import { useOptionalPanchayatContext } from '../../hooks/useOptionalPanchayatContext';
import { readSavedLocation } from '../../hooks/useLocationSelection';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

export function NotFoundPage() {
  const navigate = useNavigate();
  const params = useParams();
  const ctx = useOptionalPanchayatContext();
  const { t } = useAutoTranslate();

  const saved = readSavedLocation();
  const routeBase =
    ctx?.portalBaseUrl ||
    (params.districtId && params.mandalId && params.panchayatId
      ? `/public/${encodeURIComponent(params.districtId)}/${encodeURIComponent(
          params.mandalId
        )}/${encodeURIComponent(params.panchayatId)}`
      : '');
  const savedBase =
    saved?.districtId && saved?.mandalId && saved?.panchayatId
      ? `/public/${encodeURIComponent(saved.districtId)}/${encodeURIComponent(
          saved.mandalId
        )}/${encodeURIComponent(saved.panchayatId)}`
      : '';

  const targetBaseUrl = routeBase || savedBase;
  const villageName = t(
    ctx?.panchayat?.panchayatName || params.panchayatId || saved?.panchayatId || '',
    ctx?.panchayat?.panchayatNameTe
  );

  return (
    <section
      className={`flex min-h-[60vh] items-center justify-center px-4 py-14 sm:px-6 lg:px-8 ${
        ctx?.insidePortalLayout ? 'bg-transparent' : 'bg-[#F8FAFC]'
      }`}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white/95 p-8 text-center shadow-sm backdrop-blur-xs sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#F59E0B]">
          <AlertCircle className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#166534]">
          {t('Error 404 • Page Not Found')}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
          {t("We couldn't find that page")}
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
          {targetBaseUrl
            ? t(
                `The requested section could not be found inside ${
                  villageName || 'this Panchayat'
                } Portal. Use the buttons below to stay within this village portal.`
              )
            : `The page you requested is not available on ${appConfig.brand.title} (${appConfig.region.stateName}), or the web address may have been mistyped.`}
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          {targetBaseUrl ? (
            <>
              <Button variant="primary" size="md" to={targetBaseUrl} leftIcon={Home}>
                {villageName ? `${villageName} ${t('Home')}` : t('Portal Homepage')}
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => navigate(-1)}
                leftIcon={ArrowLeft}
              >
                {t('Go Back')}
              </Button>
            </>
          ) : (
            <>
              <Button variant="primary" size="md" to="/public" leftIcon={Compass}>
                {t('Go to Village Portal')}
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => navigate(-1)}
                leftIcon={ArrowLeft}
              >
                {t('Go Back')}
              </Button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

export default NotFoundPage;
