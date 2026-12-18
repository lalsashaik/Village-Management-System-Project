import { useEffect, useState } from 'react';
import { Building2, Info, RefreshCw, X } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Loading } from '../../components/common/Loading';
import { Button } from '../../components/common/Button';
import { CategoryFilterButton } from '../../components/common/CategoryFilterButton';
import { DepartmentCard } from '../../components/ui/DepartmentCard';
import {
  DEPARTMENT_CATEGORIES,
  getPublicDepartments,
} from '../../services/citizenServicesService';

export function DepartmentsPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDepartment, setSelectedDepartment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState([]);
  const [notice, setNotice] = useState(null);

  const loadDepartments = async () => {
    setLoading(true);
    try {
      const res = await getPublicDepartments();
      setItems(res.items || []);
      setNotice(res.notice || null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  const filteredDepartments =
    selectedCategory === 'All'
      ? items
      : items.filter((dept) => dept.category === selectedCategory);

  return (
    <>
      <PageHeader
        eyebrow="Department Directory"
        title="Government Departments"
        description="Live government department directory entries retrieved from Firebase Realtime Database."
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
              options={DEPARTMENT_CATEGORIES}
              selectedValue={selectedCategory}
              onChange={setSelectedCategory}
            />
          </div>

          {loading ? (
            <Loading message="Fetching department directory from Firebase..." />
          ) : filteredDepartments.length > 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {filteredDepartments.map((department) => (
                <DepartmentCard
                  key={department.id || department.departmentId || department.name}
                  department={department}
                  onSelectDepartment={(dept) => setSelectedDepartment(dept)}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white p-10 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-[#64748B]">
                <Building2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-[#1E293B]">
                No Department Records Found in Firebase
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-[#64748B]">
                Published records under `departments/` in Firebase Realtime Database will appear here automatically.
              </p>
              <div className="mt-6">
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={RefreshCw}
                  onClick={loadDepartments}
                >
                  Refresh from Firebase
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Department Link Info Modal */}
      {selectedDepartment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="department-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#166534]">
                  {selectedDepartment.category}
                </span>
                <h3
                  id="department-modal-title"
                  className="mt-2 text-lg font-bold text-[#1E293B]"
                >
                  {selectedDepartment.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDepartment(null)}
                className="rounded-lg p-1.5 text-[#64748B] hover:bg-slate-100 hover:text-[#1E293B] cursor-pointer"
                aria-label="Close department info modal"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
              {selectedDepartment.description}
            </p>

            {selectedDepartment.urlStatusLabel && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
                <p className="font-bold">{selectedDepartment.urlStatusLabel}</p>
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setSelectedDepartment(null)}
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

export default DepartmentsPage;
