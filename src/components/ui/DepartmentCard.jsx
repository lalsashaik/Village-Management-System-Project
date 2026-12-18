import {
  Landmark,
  FileText,
  Sprout,
  Trees,
  HeartHandshake,
  GraduationCap,
  HeartPulse,
  Users,
  Building2,
  Bus,
  ShieldAlert,
  Droplets,
  ExternalLink,
  Info,
} from 'lucide-react';

const DEPARTMENT_ICON_MAP = {
  Landmark,
  FileText,
  Sprout,
  Trees,
  HeartHandshake,
  GraduationCap,
  HeartPulse,
  Users,
  Building2,
  Bus,
  ShieldAlert,
  Droplets,
};

export function DepartmentCard({ department, onSelectDepartment }) {
  const IconComponent = DEPARTMENT_ICON_MAP[department.iconName] || Landmark;
  const hasConfiguredUrl = Boolean(department.externalUrl);

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#166534]/35 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors duration-200 group-hover:bg-[#166534] group-hover:text-white">
            <IconComponent className="h-6 w-6" aria-hidden="true" />
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#64748B]">
            {department.category}
          </span>
        </div>

        <h2 className="mt-5 text-lg font-bold text-[#1E293B] group-hover:text-[#166534]">
          {department.name}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
          {department.description}
        </p>
      </div>

      <div className="mt-5 border-t border-[#E2E8F0]/80 pt-4">
        {hasConfiguredUrl ? (
          <a
            href={department.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] hover:text-[#14532D]"
          >
            <span>Visit Portal</span>
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
        ) : (
          <button
            type="button"
            onClick={() => onSelectDepartment?.(department)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] transition-colors hover:text-[#14532D] cursor-pointer"
          >
            <Info className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
            <span>Department Portal Info</span>
          </button>
        )}
      </div>
    </article>
  );
}

export default DepartmentCard;
