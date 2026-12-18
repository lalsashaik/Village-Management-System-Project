import { Home, Compass, AlertCircle } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { appConfig } from '../../config/appConfig';

export function NotFoundPage() {
  return (
    <section className="flex min-h-[65vh] items-center justify-center bg-[#F8FAFC] px-4 py-16 sm:px-6 lg:px-8">
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-[#F59E0B]">
          <AlertCircle className="h-8 w-8" aria-hidden="true" />
        </div>

        <p className="mt-5 text-xs font-bold uppercase tracking-widest text-[#166534]">
          Error 404 &bull; Page Not Found
        </p>
        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#1E293B] sm:text-3xl">
          We couldn&rsquo;t find that page
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#64748B] sm:text-base">
          The page you requested is not available on {appConfig.brand.title} (
          {appConfig.region.stateName}), or the web address may have been mistyped.
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button variant="primary" size="md" to="/public" leftIcon={Home}>
            Go to Homepage
          </Button>
          <Button
            variant="secondary"
            size="md"
            to="/public/explore"
            leftIcon={Compass}
          >
            Explore Your Village
          </Button>
        </div>
      </div>
    </section>
  );
}

export default NotFoundPage;
