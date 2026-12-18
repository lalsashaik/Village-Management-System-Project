/**
 * Modern sleek animated atmospheric backdrop for Mana Ooru.
 * Combines warm dawn ambient aurora orbs, subtle floating light particles,
 * rotating geometric lotus rings, graceful gliding birds, and emerald horizon waves.
 */
const FLOATING_MOTES = [
  { left: '12%', top: '24%', size: 'h-2.5 w-2.5', color: 'bg-emerald-500/40', delay: '0s' },
  { left: '26%', top: '62%', size: 'h-2 w-2', color: 'bg-amber-400/50', delay: '1.8s' },
  { left: '48%', top: '34%', size: 'h-3 w-3', color: 'bg-emerald-400/35', delay: '3.2s' },
  { left: '68%', top: '70%', size: 'h-2 w-2', color: 'bg-amber-500/45', delay: '0.9s' },
  { left: '82%', top: '28%', size: 'h-2.5 w-2.5', color: 'bg-emerald-500/40', delay: '2.5s' },
  { left: '90%', top: '56%', size: 'h-2 w-2', color: 'bg-amber-400/45', delay: '4.1s' },
];

export function AndhraVillageBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-br from-[#F8FAFC] via-[#ECFDF5] to-[#FFFBEB]"
    >
      {/* Subtle Architectural Grid Mesh */}
      <div className="absolute inset-0 vms-bg-grid opacity-70" />

      {/* Soft Luminous Aurora Gradient Orbs */}
      <div className="absolute -left-28 -top-28 h-[28rem] w-[28rem] rounded-full bg-emerald-400/20 blur-3xl vms-animate-orb" />
      <div className="absolute -right-24 top-1/4 h-[26rem] w-[26rem] rounded-full bg-amber-300/25 blur-3xl vms-animate-orb vms-delay-300" />
      <div className="absolute bottom-0 left-1/3 h-[24rem] w-[24rem] rounded-full bg-[#166534]/15 blur-3xl vms-animate-orb vms-delay-150" />

      {/* Floating Morning Light Particles */}
      {FLOATING_MOTES.map((mote, idx) => (
        <span
          key={idx}
          style={{ left: mote.left, top: mote.top, animationDelay: mote.delay }}
          className={`absolute rounded-full blur-[1px] vms-animate-particle ${mote.size} ${mote.color}`}
        />
      ))}

      {/* Delicate Rotating Concentric Lotus/Mandala Hairlines */}
      <svg
        viewBox="0 0 400 400"
        className="absolute left-1/2 top-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 opacity-[0.045] vms-animate-spin-slow sm:h-[46rem] sm:w-[46rem]"
        fill="none"
      >
        <g stroke="#166534" strokeWidth="1.2">
          <circle cx="200" cy="200" r="190" strokeDasharray="5 7" />
          <circle cx="200" cy="200" r="150" />
          <circle cx="200" cy="200" r="108" strokeDasharray="3 5" />
          {Array.from({ length: 16 }).map((_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 22.5} 200 200)`}
              d="M200 24 C216 68 216 108 200 140 C184 108 184 68 200 24 Z"
            />
          ))}
        </g>
      </svg>

      {/* Graceful Gliding Bird Silhouettes */}
      <div className="absolute left-0 top-[14%] vms-animate-birds">
        <svg width="140" height="44" viewBox="0 0 140 44" fill="none">
          <g stroke="#14532D" strokeWidth="1.8" strokeLinecap="round" strokeOpacity="0.45">
            <path className="vms-animate-wing" d="M10 22 Q16 15 22 22 Q28 15 34 22" />
            <path
              className="vms-animate-wing"
              style={{ animationDelay: '0.22s' }}
              d="M46 14 Q51 8 56 14 Q61 8 66 14"
            />
            <path
              className="vms-animate-wing"
              style={{ animationDelay: '0.42s' }}
              d="M80 26 Q85 20 90 26 Q95 20 100 26"
            />
          </g>
        </svg>
      </div>

      {/* Smooth Minimalist Layered Emerald Horizon Waves */}
      <svg
        viewBox="0 0 1440 260"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 h-32 w-full sm:h-44 lg:h-52"
      >
        <path
          d="M0,120 C240,60 480,170 740,115 C1020,55 1240,145 1440,95 L1440,260 L0,260 Z"
          fill="#166534"
          fillOpacity="0.10"
        />
        <path
          d="M0,165 C320,105 560,210 860,150 C1120,98 1300,175 1440,140 L1440,260 L0,260 Z"
          fill="#166534"
          fillOpacity="0.18"
        />
        <path
          d="M0,205 C360,168 720,235 1080,185 C1260,160 1360,190 1440,175 L1440,260 L0,260 Z"
          fill="#14532D"
          fillOpacity="0.28"
        />
      </svg>
    </div>
  );
}

export default AndhraVillageBackdrop;
