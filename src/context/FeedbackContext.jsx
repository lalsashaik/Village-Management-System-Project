import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import apLogo from '../assets/images/aplogo.png';

const FeedbackContext = createContext(null);

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function resolveActionMeta(method, urlString) {
  const m = String(method || 'GET').toUpperCase();
  const u = String(urlString || '').toLowerCase();

  if (u.includes('/about-panchayat')) {
    return {
      loadingLabel: 'Saving About Panchayat Profile...',
      successTitle: 'About Panchayat Saved!',
      successMessage: 'Panchayat Profile details updated in database and published.',
    };
  }
  if (u.includes('/web-management/carousel')) {
    return m === 'DELETE'
      ? {
          loadingLabel: 'Removing Carousel Slide...',
          successTitle: 'Slide Removed',
          successMessage: 'Homepage carousel updated successfully.',
        }
      : {
          loadingLabel: 'Uploading Carousel Slide...',
          successTitle: 'Carousel Updated!',
          successMessage: 'Homepage carousel image saved and published live.',
        };
  }
  if (u.includes('/web-management/gallery')) {
    return m === 'DELETE'
      ? {
          loadingLabel: 'Removing Gallery Photo...',
          successTitle: 'Photo Removed',
          successMessage: 'Village photo gallery updated successfully.',
        }
      : {
          loadingLabel: 'Uploading Village Photo...',
          successTitle: 'Gallery Photo Added!',
          successMessage: 'Photo published to Village Gallery.',
        };
  }
  if (u.includes('/web-management/ticker')) {
    return {
      loadingLabel: m === 'DELETE' ? 'Removing Scrolling Update...' : 'Publishing Scrolling Update...',
      successTitle: m === 'DELETE' ? 'Update Removed' : 'Ticker Updated!',
      successMessage: 'Live scrolling message ribbon updated.',
    };
  }
  if (u.includes('/web-management/homepage-overview') || u.includes('/web-management/page/')) {
    return {
      loadingLabel: 'Saving Website Content...',
      successTitle: 'Content Saved!',
      successMessage: 'Website changes saved and published.',
    };
  }
  if (u.includes('/web-management/facilities') || u.includes('/portal/facilities')) {
    return {
      loadingLabel: m === 'DELETE' ? 'Removing Facility...' : 'Saving Facility Details...',
      successTitle: m === 'DELETE' ? 'Facility Removed' : 'Facility Saved!',
      successMessage: 'Village facility directory updated.',
    };
  }
  if (u.includes('/web-management/contacts')) {
    return {
      loadingLabel: m === 'DELETE' ? 'Removing Contact...' : 'Saving Contact Details...',
      successTitle: m === 'DELETE' ? 'Contact Removed' : 'Contact Saved!',
      successMessage: 'Panchayat public contacts updated.',
    };
  }
  if (u.includes('/certificates/public/service-requests')) {
    return {
      loadingLabel: 'Submitting Service Request...',
      successTitle: 'Service Request Submitted!',
      successMessage: 'Your application reference number has been generated.',
    };
  }
  if (u.includes('/certificates/public/complaints')) {
    return {
      loadingLabel: 'Registering Complaint...',
      successTitle: 'Complaint Registered!',
      successMessage: 'Your grievance has been logged with the Panchayat desk.',
    };
  }
  if (u.includes('/certificates/public/appointments')) {
    return {
      loadingLabel: 'Booking Appointment...',
      successTitle: 'Appointment Booked!',
      successMessage: 'Your Gram Sachivalayam appointment request is confirmed.',
    };
  }
  if (u.includes('/certificates/public/feedback')) {
    return {
      loadingLabel: 'Submitting Feedback...',
      successTitle: 'Feedback Submitted!',
      successMessage: 'Thank you for sharing your feedback with Mana Ooru.',
    };
  }
  if (u.includes('/certificates/public/resubmit') || u.includes('/certificates/public/apply')) {
    return {
      loadingLabel: 'Uploading & Submitting Application...',
      successTitle: 'Submission Successful!',
      successMessage: 'Your documents and request were received successfully.',
    };
  }
  if (u.includes('/certificates/employee/')) {
    if (u.includes('verifier-action')) {
      return {
        loadingLabel: 'Recording Verification Decision...',
        successTitle: 'Verification Updated!',
        successMessage: 'Application workflow status updated.',
      };
    }
    if (u.includes('secretary-action')) {
      return {
        loadingLabel: 'Processing Secretary Approval...',
        successTitle: 'Approval Decision Saved!',
        successMessage: 'Certificate approval status updated successfully.',
      };
    }
    if (u.includes('/apply')) {
      return {
        loadingLabel: 'Submitting Certificate Application...',
        successTitle: 'Application Submitted!',
        successMessage: 'Certificate application forwarded for verification.',
      };
    }
    return {
      loadingLabel: 'Updating Certificate Record...',
      successTitle: 'Updated Successfully!',
      successMessage: 'Certificate workflow settings saved.',
    };
  }
  if (u.includes('/administration')) {
    return {
      loadingLabel: m === 'DELETE' ? 'Removing Official Record...' : 'Saving Administration Record...',
      successTitle: m === 'DELETE' ? 'Record Removed' : 'Administration Saved!',
      successMessage: 'Administration directory updated cleanly.',
    };
  }
  if (u.includes('/employees') || u.includes('/employee/profile')) {
    return {
      loadingLabel: 'Updating Employee Profile...',
      successTitle: 'Employee Record Saved!',
      successMessage: 'Employee directory changes saved successfully.',
    };
  }
  if (u.includes('/content/records') || u.includes('/portal/records')) {
    return {
      loadingLabel: m === 'DELETE' ? 'Deleting Record...' : 'Saving Record...',
      successTitle: m === 'DELETE' ? 'Record Deleted' : 'Record Saved!',
      successMessage: 'Information updated in database.',
    };
  }
  if (u.includes('/portal/complaints/transition')) {
    return {
      loadingLabel: 'Updating Complaint Status...',
      successTitle: 'Complaint Status Updated!',
      successMessage: 'Citizen grievance workflow updated.',
    };
  }
  if (u.includes('/geography') || u.includes('/constituenc')) {
    return {
      loadingLabel: 'Updating Location Mapping...',
      successTitle: 'Mapping Saved!',
      successMessage: 'Location and constituency mapping updated.',
    };
  }
  if (u.includes('/drive/')) {
    return {
      loadingLabel: m === 'DELETE' ? 'Deleting File from Drive...' : 'Updating Drive Status...',
      successTitle: m === 'DELETE' ? 'File Deleted' : 'Drive Action Completed!',
      successMessage: 'Google Drive record synchronized.',
    };
  }

  return {
    loadingLabel: m === 'DELETE' ? 'Deleting Record...' : 'Saving Changes...',
    successTitle: m === 'DELETE' ? 'Deleted Successfully!' : 'Saved Successfully!',
    successMessage: 'Your action completed successfully.',
  };
}

let toastSeq = 0;

export function FeedbackProvider({ children }) {
  const [activeActions, setActiveActions] = useState([]);
  const [toasts, setToasts] = useState([]);
  const originalFetchRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const pushToast = useCallback(
    (type, title, message, duration = 4000) => {
      const id = ++toastSeq;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message, duration }]);
      if (duration > 0) {
        setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
      return id;
    },
    [dismissToast]
  );

  const showSuccess = useCallback(
    (title, message = '') => pushToast('success', title, message, 4200),
    [pushToast]
  );

  const showError = useCallback(
    (title, message = '') => pushToast('error', title, message, 5200),
    [pushToast]
  );

  const showInfo = useCallback(
    (title, message = '') => pushToast('info', title, message, 3800),
    [pushToast]
  );

  const beginAction = useCallback((label = 'Processing...') => {
    const id = `act_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setActiveActions((prev) => [...prev, { id, label }]);
    return id;
  }, []);

  const endAction = useCallback((id) => {
    setActiveActions((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Automatically wrap mutating `/api/` fetch requests with animated loader + success/error toasts
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.fetch !== 'function') return undefined;
    if (window.fetch.__vmsWrapped) return undefined;

    const nativeFetch = window.fetch.bind(window);
    originalFetchRef.current = nativeFetch;

    const wrappedFetch = async (input, init = {}) => {
      const urlString = typeof input === 'string' ? input : input?.url || '';
      const method = String(
        init?.method || (typeof input !== 'string' ? input?.method : '') || 'GET'
      ).toUpperCase();

      const isApiCall = urlString.includes('/api/');
      const isSilentTranslate = urlString.includes('/api/public/translate');
      const isSilentAuthLookup = urlString.includes('/api/auth/resolve-identifier');
      const shouldTrack =
        isApiCall && !isSilentTranslate && !isSilentAuthLookup && MUTATING_METHODS.has(method);

      if (!shouldTrack) {
        return nativeFetch(input, init);
      }

      const meta = resolveActionMeta(method, urlString);
      const actId = beginAction(meta.loadingLabel);

      try {
        const res = await nativeFetch(input, init);
        const contentType = String(res.headers.get('content-type') || '').toLowerCase();
        if (!contentType.includes('application/json')) {
          return res;
        }
        const cloned = res.clone();
        if (res.ok) {
          cloned
            .json()
            .then((json) => {
              const serverMsg = json?.message || meta.successMessage;
              showSuccess(meta.successTitle, serverMsg);
            })
            .catch(() => {
              showSuccess(meta.successTitle, meta.successMessage);
            });
        } else {
          cloned
            .json()
            .then((json) => {
              showError('Action Failed', json?.error || `Request failed (HTTP ${res.status}).`);
            })
            .catch(() => {
              showError('Action Failed', `Request failed (HTTP ${res.status}).`);
            });
        }
        return res;
      } catch (err) {
        showError('Network Error', err?.message || 'Unable to reach server.');
        throw err;
      } finally {
        endAction(actId);
      }
    };

    wrappedFetch.__vmsWrapped = true;
    window.fetch = wrappedFetch;

    return () => {
      if (originalFetchRef.current) {
        window.fetch = originalFetchRef.current;
      }
    };
  }, [beginAction, endAction, showSuccess, showError]);

  const currentLoadingLabel = activeActions[activeActions.length - 1]?.label || '';
  const isBusy = activeActions.length > 0;

  const value = useMemo(
    () => ({
      isBusy,
      showSuccess,
      showError,
      showInfo,
      beginAction,
      endAction,
    }),
    [isBusy, showSuccess, showError, showInfo, beginAction, endAction]
  );

  return (
    <FeedbackContext.Provider value={value}>
      {children}

      {/* Top Indeterminate Action Progress Bar */}
      {isBusy && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-x-0 top-0 z-[90] h-1 overflow-hidden bg-emerald-100/80"
        >
          <div className="vms-loader-bar h-full w-1/3 rounded-full bg-gradient-to-r from-[#166534] via-[#F59E0B] to-[#14532D]" />
        </div>
      )}

      {/* Clean Centered AP Logo Circular Loader during Saves & Submissions */}
      {isBusy && (
        <div
          role="status"
          aria-live="assertive"
          aria-label={currentLoadingLabel}
          className="fixed inset-0 z-[85] flex items-center justify-center bg-slate-900/25 p-4 backdrop-blur-[2px]"
        >
          <div className="vms-animate-scale-in flex flex-col items-center gap-3.5 rounded-3xl border border-emerald-900/15 bg-white/95 px-8 py-6 shadow-2xl">
            <div className="relative flex h-24 w-24 items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-amber-300/25 blur-md vms-animate-halo"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 animate-spin rounded-full border-4 border-emerald-100 border-t-[#166534] border-r-[#F59E0B]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-2 rounded-full border-2 border-dashed border-[#166534]/30 vms-animate-spin-slow"
              />
              <div className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white p-1.5 shadow-xs">
                <img
                  src={apLogo}
                  alt="Mana Ooru Processing"
                  className="h-full w-full object-contain"
                />
              </div>
            </div>

            <div className="text-center">
              <p className="font-telugu text-sm font-bold text-[#14532D]">మన ఊరు</p>
              <p className="mt-0.5 text-xs font-bold text-[#1E293B]">{currentLoadingLabel}</p>
            </div>
          </div>
        </div>
      )}

      {/* Animated Toast Notification Stack (Success / Error / Info) */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-label="Notifications"
          className="pointer-events-none fixed right-4 top-4 z-[95] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2.5 sm:right-6 sm:top-6"
        >
          {toasts.map((toast) => {
            const isSuccess = toast.type === 'success';
            const isError = toast.type === 'error';
            const IconComp = isSuccess ? CheckCircle2 : isError ? AlertCircle : Info;

            return (
              <div
                key={toast.id}
                role="status"
                className={`pointer-events-auto vms-toast-enter relative overflow-hidden rounded-2xl border bg-white/95 p-4 shadow-xl backdrop-blur-md ${
                  isSuccess
                    ? 'border-emerald-200 ring-1 ring-emerald-500/15'
                    : isError
                      ? 'border-red-200 ring-1 ring-red-500/15'
                      : 'border-sky-200 ring-1 ring-sky-500/15'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`vms-check-pop flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      isSuccess
                        ? 'bg-emerald-100 text-[#166534]'
                        : isError
                          ? 'bg-red-100 text-red-700'
                          : 'bg-sky-100 text-sky-700'
                    }`}
                  >
                    <IconComp className="h-5 w-5" aria-hidden="true" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold tracking-tight text-[#1E293B] sm:text-sm">
                      {toast.title}
                    </p>
                    {toast.message && (
                      <p className="mt-0.5 text-xs leading-snug text-[#64748B]">
                        {toast.message}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => dismissToast(toast.id)}
                    aria-label="Close notification"
                    className="shrink-0 rounded-lg p-1 text-[#94A3B8] transition-colors hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Animated Auto-Dismiss Progress Bar */}
                <div
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-1 bg-slate-100"
                >
                  <div
                    style={{ animationDuration: `${toast.duration}ms` }}
                    className={`vms-toast-progress h-full origin-left ${
                      isSuccess
                        ? 'bg-gradient-to-r from-[#166534] to-[#F59E0B]'
                        : isError
                          ? 'bg-red-600'
                          : 'bg-sky-600'
                    }`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    return {
      isBusy: false,
      showSuccess: () => {},
      showError: () => {},
      showInfo: () => {},
      beginAction: () => '',
      endAction: () => {},
    };
  }
  return ctx;
}
