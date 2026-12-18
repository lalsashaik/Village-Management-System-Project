import { useEffect, useState } from 'react';
import { BellOff, Info, RefreshCw, X } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { CategoryFilterButton } from '../../components/common/CategoryFilterButton';
import { NotificationCard } from '../../components/ui/NotificationCard';
import {
  getPublicNotifications,
  NOTIFICATION_CATEGORIES,
} from '../../services/citizenServicesService';

export function NotificationsPage() {
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedNotification, setSelectedNotification] = useState(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState(null);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await getPublicNotifications();
      setItems(res.items || []);
      setNotice(res.notice || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const filteredNotifications =
    activeCategory === 'All'
      ? items
      : items.filter((item) => item.category === activeCategory);

  return (
    <>
      <PageHeader
        eyebrow="Citizen Updates & Tenders"
        title="Notifications"
        description="Live public notices, Panchayat announcements, and tender updates fetched from Firebase Realtime Database."
      />

      <section className="py-5 sm:py-7">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {notice && (
            <div className="mb-8 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950 sm:text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span>{notice}</span>
            </div>
          )}

          {/* Compact Filter Button */}
          <div className="mb-6 flex items-center justify-end">
            <CategoryFilterButton
              label="Filter"
              options={NOTIFICATION_CATEGORIES}
              selectedValue={activeCategory}
              onChange={setActiveCategory}
            />
          </div>

          {loading ? (
            <Loading message="Fetching live notifications from Firebase..." />
          ) : filteredNotifications.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredNotifications.map((notification) => (
                <NotificationCard
                  key={notification.id}
                  notification={notification}
                  onViewDetails={(item) => setSelectedNotification(item)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#64748B]">
                <BellOff className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#1E293B]">
                No Published Notifications{activeCategory !== 'All' ? ` in "${activeCategory}"` : ''}
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
                No published notifications are currently stored in Firebase for this filter.
              </p>
              <div className="mt-6 flex justify-center gap-3">
                {activeCategory !== 'All' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setActiveCategory('All')}
                  >
                    Show All Categories
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={RefreshCw}
                  onClick={loadNotifications}
                >
                  Refresh from Firebase
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Notification Details Modal */}
      {selectedNotification && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="notification-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#166534]">
                  {selectedNotification.category}
                </span>
                <h3
                  id="notification-modal-title"
                  className="mt-2 text-lg font-bold text-[#1E293B]"
                >
                  {selectedNotification.title}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#64748B]">
                  {selectedNotification.date}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedNotification(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                aria-label="Close notification details"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#64748B]">
              {selectedNotification.details}
            </p>

            <div className="mt-6 flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setSelectedNotification(null)}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default NotificationsPage;
