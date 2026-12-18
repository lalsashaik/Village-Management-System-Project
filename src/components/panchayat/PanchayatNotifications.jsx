import { useMemo, useState } from 'react';
import {
  BellOff,
  Calendar,
  Paperclip,
  Tag,
  ArrowRight,
  X,
} from 'lucide-react';
import { SectionTitle } from '../common/SectionTitle';
import { Button } from '../common/Button';
import { CategoryFilterButton } from '../common/CategoryFilterButton';
import { useAutoTranslate } from '../../hooks/useAutoTranslate';

const PANCHAYAT_NOTIFICATION_CATEGORIES = [
  'All',
  'General',
  'Panchayat',
  'Village Development',
  'Education',
  'Agriculture',
  'Horticulture',
  'Animal Husbandry',
  'Welfare',
  'Emergency',
  'Government Scheme',
  'Tender',
];

const PAGE_SIZE = 6;

function formatDateLabel(dateValue) {
  if (!dateValue) return 'Published';
  const parsed = Date.parse(dateValue);
  if (Number.isNaN(parsed)) return String(dateValue);
  return new Date(parsed).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function PanchayatNotifications({
  notifications = [],
  panchayatName,
  isLoading = false,
}) {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [activeNotification, setActiveNotification] = useState(null);
  const { t } = useAutoTranslate();

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return notifications;
    return notifications.filter(
      (n) =>
        String(n.category || '').toLowerCase() ===
        selectedCategory.toLowerCase()
    );
  }, [notifications, selectedCategory]);

  const visibleItems = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <section
      id="panchayat-notifications"
      className="scroll-mt-24 border-b border-emerald-900/10 bg-transparent py-6 sm:py-8"
    >
      <div className="mx-auto max-w-[1440px] px-3 sm:px-5 lg:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle
            align="left"
            eyebrow={t('Public Notices')}
            title={t('Latest Notifications & Updates')}
            description={t(
              `Published announcements, circulars, and notices for ${
                panchayatName || 'this Panchayat'
              }.`
            )}
          />

          <CategoryFilterButton
            label="Filter"
            options={PANCHAYAT_NOTIFICATION_CATEGORIES}
            selectedValue={selectedCategory}
            onChange={(category) => {
              setSelectedCategory(category);
              setVisibleCount(PAGE_SIZE);
            }}
            translate={t}
          />
        </div>

        {/* Loading Skeleton */}
        {isLoading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-44 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white p-6"
              />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-8 text-center sm:p-10">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#64748B]">
              <BellOff className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#1E293B]">
              {t('No Published Notifications Yet')}
              {selectedCategory !== 'All' ? ` (${t(selectedCategory)})` : ''}
            </h3>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
              {t(
                `There are currently no active public notifications published for ${
                  panchayatName || 'this Panchayat'
                }.`
              )}
            </p>
            {selectedCategory !== 'All' && (
              <div className="mt-5">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedCategory('All')}
                >
                  {t('All')}
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleItems.map((item) => {
                const hasAttachment = Boolean(
                  item.attachmentUrl ||
                    (Array.isArray(item.attachments) && item.attachments.length > 0)
                );
                const isEmergency =
                  String(item.category || '').toLowerCase() === 'emergency';

                return (
                  <article
                    key={item.notificationId}
                    className="flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs transition-all hover:border-[#166534]/35 hover:shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${
                            isEmergency
                              ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                              : 'bg-emerald-50 text-[#166534] ring-1 ring-[#166534]/20'
                          }`}
                        >
                          <Tag className="h-3 w-3" aria-hidden="true" />
                          {t(item.category || 'General')}
                        </span>

                        {hasAttachment && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                            <Paperclip className="h-3 w-3" aria-hidden="true" />
                            {t('Attachment')}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-3 text-base font-bold text-[#1E293B]">
                        {t(item.title, item.titleTe)}
                      </h3>

                      <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                        <Calendar className="h-3.5 w-3.5 text-[#F59E0B]" aria-hidden="true" />
                        <span>{formatDateLabel(item.publishedAt)}</span>
                      </p>

                      <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#64748B]">
                        {t(item.description, item.descriptionTe)}
                      </p>
                    </div>

                    <div className="mt-5 border-t border-[#E2E8F0]/80 pt-3">
                      <button
                        type="button"
                        onClick={() => setActiveNotification(item)}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D] cursor-pointer"
                      >
                        <span>{t('View Details')}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasMore && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                >
                  {t('Load More Updates')}
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Notification Details Modal */}
      {activeNotification && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="panchayat-notif-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#166534]">
                  {t(activeNotification.category || 'General')}
                </span>
                <h3
                  id="panchayat-notif-modal-title"
                  className="mt-2 text-lg font-bold text-[#1E293B]"
                >
                  {t(activeNotification.title, activeNotification.titleTe)}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#64748B]">
                  {t('Published')}: {formatDateLabel(activeNotification.publishedAt)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setActiveNotification(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                aria-label="Close notification details"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[#64748B]">
              {t(activeNotification.description, activeNotification.descriptionTe)}
            </p>

            {activeNotification.attachmentUrl && (
              <div className="mt-4">
                <a
                  href={activeNotification.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] underline-offset-4 hover:underline"
                >
                  <Paperclip className="h-4 w-4" aria-hidden="true" />
                  <span>Open Attachment</span>
                </a>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setActiveNotification(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default PanchayatNotifications;
