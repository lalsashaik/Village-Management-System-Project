import {
  MapPin,
  Landmark,
  GraduationCap,
  Building2,
  Sprout,
  HeartHandshake,
  Network,
  BellRing,
  ArrowRight,
} from 'lucide-react';

const ICON_MAP = {
  MapPin,
  Landmark,
  GraduationCap,
  Building2,
  Sprout,
  HeartHandshake,
  Network,
  BellRing,
};

export function FeatureCard({ feature, onExplore }) {
  const IconComponent = ICON_MAP[feature.iconName] || MapPin;

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-[#166534]/35 hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-[#166534] transition-colors duration-200 group-hover:bg-[#166534] group-hover:text-white">
            <IconComponent className="h-6 w-6" aria-hidden="true" />
          </div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-[#64748B]">
            {feature.category}
          </span>
        </div>

        <h3 className="mt-5 text-lg font-bold text-[#1E293B] group-hover:text-[#166534]">
          {feature.title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[#64748B]">
          {feature.description}
        </p>
      </div>

      <div className="mt-5 border-t border-[#E2E8F0]/80 pt-4">
        <button
          type="button"
          onClick={() => onExplore?.(feature)}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#166534] transition-colors hover:text-[#14532D] cursor-pointer"
        >
          <span>Explore {feature.title}</span>
          <ArrowRight
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </button>
      </div>
    </article>
  );
}

export default FeatureCard;
