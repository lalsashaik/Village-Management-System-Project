import { BrowserRouter } from 'react-router-dom';
import { ShieldAlert, X } from 'lucide-react';
import { LanguageProvider } from './context/LanguageContext';
import { EmployeeAuthProvider } from './context/EmployeeAuthContext';
import { FeedbackProvider } from './context/FeedbackContext';
import { AppRoutes } from './routes/AppRoutes';
import { useSecurityDeterrents } from './hooks/useSecurityDeterrents';

export function App() {
  const { notice, dismissNotice } = useSecurityDeterrents();

  return (
    <LanguageProvider>
      <EmployeeAuthProvider>
        <FeedbackProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>

          {notice && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none fixed inset-x-0 top-4 z-[130] flex justify-center px-4 sm:justify-end sm:px-6"
            >
              <div className="pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-amber-300 bg-white/95 p-3.5 shadow-xl ring-1 ring-black/5 backdrop-blur-md vms-toast-enter">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-[#B45309]">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#B45309]">
                    Mana Ooru &bull; Government Site
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-[#1E293B]">{notice.title}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
                    {notice.message}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={dismissNotice}
                  aria-label="Close notification"
                  className="shrink-0 rounded-lg p-1 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </FeedbackProvider>
      </EmployeeAuthProvider>
    </LanguageProvider>
  );
}

export default App;
