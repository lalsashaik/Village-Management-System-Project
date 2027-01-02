/**
 * Crisp 16:9 miniature animated preview card matching the exact live theme architecture
 * (gradient sky, theme navbar stripe, rotating lotus mandala rings, 3 horizon waves,
 * and animated signature festival effects — zero static background photo clutter).
 */
export function ThemePreviewCardVisual({ themeItem }) {
  const key = themeItem?.key || 'classic';
  const primary = themeItem?.primaryHex || '#166534';
  const accent = themeItem?.accentHex || '#F59E0B';
  const wave = themeItem?.waveColor || primary;
  const mandala = themeItem?.mandalaColor || primary;

  return (
    <div className={`relative aspect-video w-full overflow-hidden ${themeItem?.backdropClass || 'bg-slate-50'}`}>
      {/* Architectural Mini Grid */}
      <div className="absolute inset-0 vms-bg-grid opacity-55" />

      {/* Top Stripe + Mini Header Bar Preview */}
      <div className={`absolute inset-x-0 top-0 h-1.5 ${themeItem?.topStripeClass || ''}`} />
      <div
        className={`absolute inset-x-4 top-3.5 h-3.5 rounded-full opacity-90 shadow-2xs ${
          themeItem?.navBgClass || 'bg-[#166534]'
        }`}
      />

      {/* Luminous Mini Orbs */}
      <div className={`absolute -left-6 -top-4 h-24 w-24 rounded-full blur-xl ${themeItem?.orb1Class || ''}`} />
      <div className={`absolute -right-6 bottom-0 h-24 w-24 rounded-full blur-xl ${themeItem?.orb2Class || ''}`} />

      {/* Center Subtle Lotus Mandala Hairline */}
      <svg
        viewBox="0 0 200 200"
        className="absolute left-1/2 top-1/2 h-28 w-28 -translate-x-1/2 -translate-y-1/2 opacity-[0.14] vms-animate-spin-slow"
        fill="none"
      >
        <g stroke={mandala} strokeWidth="1.2">
          <circle cx="100" cy="100" r="88" strokeDasharray="4 4" />
          <circle cx="100" cy="100" r="62" />
          {Array.from({ length: 12 }).map((_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 30} 100 100)`}
              d="M100 18 C108 42 108 62 100 82 C92 62 92 42 100 18 Z"
            />
          ))}
        </g>
      </svg>

      {/* Theme-Specific Crisp Mini Vector Scene */}
      {key === 'classic' && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          <g stroke="#14532D" strokeWidth="1.6" strokeLinecap="round" strokeOpacity="0.5">
            <path d="M46 56 Q52 49 58 56 Q64 49 70 56" />
            <path d="M84 44 Q89 38 94 44 Q99 38 104 44" />
            <path d="M116 60 Q121 54 126 60 Q131 54 136 60" />
          </g>
        </svg>
      )}

      {key === 'new_year' && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          <path d="M0 64 Q80 42 160 66 T320 56" stroke="#4F46E5" strokeWidth="2" strokeOpacity="0.35" />
          <path d="M0 78 Q80 96 160 72 T320 82" stroke="#F59E0B" strokeWidth="2" strokeOpacity="0.4" />
          {/* Pearl firework bursts */}
          {[
            { cx: 74, cy: 62, c: '#D97706' },
            { cx: 244, cy: 58, c: '#4F46E5' },
          ].map((b, idx) => (
            <g key={idx}>
              {Array.from({ length: 12 }).map((_, j) => {
                const a = (Math.PI * 2 * j) / 12;
                return (
                  <g key={j} fill={b.c}>
                    <circle cx={b.cx + Math.cos(a) * 20} cy={b.cy + Math.sin(a) * 20} r="2.2" opacity="0.85" />
                    <circle cx={b.cx + Math.cos(a) * 11} cy={b.cy + Math.sin(a) * 11} r="1.4" opacity="0.5" />
                  </g>
                );
              })}
              <circle cx={b.cx} cy={b.cy} r="3" fill="#F59E0B" />
            </g>
          ))}
        </svg>
      )}

      {(key === 'ramzan' || key === 'bakrid') && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          {/* Hanging Brass Fanoos Lanterns */}
          {[42, 74, 250, 282].map((lx, idx) => (
            <g key={lx}>
              <line x1={lx} y1="16" x2={lx} y2={idx % 2 === 0 ? 44 : 58} stroke="#B45309" strokeWidth="1.2" />
              <polygon
                points={`${lx},${idx % 2 === 0 ? 44 : 58} ${lx + 7},${idx % 2 === 0 ? 54 : 68} ${lx + 4},${idx % 2 === 0 ? 68 : 82} ${lx - 4},${idx % 2 === 0 ? 68 : 82} ${lx - 7},${idx % 2 === 0 ? 54 : 68}`}
                fill="#F59E0B"
                fillOpacity="0.85"
                stroke="#92400E"
                strokeWidth="0.9"
              />
            </g>
          ))}
          {/* Clean Crescent + 8-point Star */}
          <path d="M214 48 A14 14 0 1 0 214 74 A11 11 0 1 1 214 48 Z" fill="#F59E0B" />
          <polygon points="222,55 224,60 229,60 225,63 226,68 222,65 218,68 219,63 215,60 220,60" fill="#F59E0B" />
          {/* Masjid Dome Arch Silhouette */}
          <path d="M128 150 L128 122 Q160 96 192 122 L192 150 Z" fill={primary} fillOpacity="0.2" />
        </svg>
      )}

      {key === 'sankranthi' && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          {[
            { x: 64, y: 66, c: '#EA580C', r: -12 },
            { x: 256, y: 60, c: '#0284C7', r: 14 },
            { x: 222, y: 92, c: '#E11D48', r: 8 },
          ].map((k, idx) => (
            <g key={idx} transform={`translate(${k.x} ${k.y}) rotate(${k.r})`}>
              <polygon points="0,-13 10,0 0,14 -10,0" fill={k.c} fillOpacity="0.88" />
              <path d="M0 14 Q4 22 -3 30" stroke={k.c} strokeWidth="1.4" />
            </g>
          ))}
        </svg>
      )}

      {key === 'deepavali' && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          {[68, 128, 192, 252].map((dx, idx) => (
            <g key={dx} transform={`translate(${dx} ${idx % 2 === 0 ? 116 : 74})`}>
              <circle cx="0" cy="-6" r="14" fill="#F59E0B" fillOpacity="0.22" />
              <ellipse cx="0" cy="-4" rx="3.5" ry="6" fill="#F59E0B" />
              <path d="M-10 4 Q0 12 10 4 Z" fill="#92400E" />
            </g>
          ))}
        </svg>
      )}

      {(key === 'ugadi' || key === 'sri_rama_navami' || key === 'vinayaka_chavithi' || key === 'vijayadashami') && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          <path d="M0 36 Q160 52 320 36" stroke="#15803D" strokeWidth="1.5" strokeOpacity="0.45" />
          {[36, 76, 116, 160, 204, 244, 284].map((lx) => (
            <path key={lx} d={`M${lx} 42 C${lx + 5} 50 ${lx + 4} 58 ${lx} 62 C${lx - 4} 58 ${lx - 5} 50 ${lx} 42 Z`} fill="#15803D" fillOpacity="0.55" />
          ))}
          {[80, 125, 205, 250].map((px, i) => (
            <circle key={px} cx={px} cy={78 + i * 10} r="3.5" fill={accent} fillOpacity="0.7" />
          ))}
        </svg>
      )}

      {(key === 'independence_day' || key === 'republic_day' || key === 'gandhi_jayanti') && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          <path d="M0 64 Q80 48 160 66 T320 58" stroke="#FF9933" strokeWidth="4" strokeOpacity="0.5" />
          <path d="M0 70 Q80 54 160 72 T320 64" stroke="#FFFFFF" strokeWidth="3.5" strokeOpacity="0.8" />
          <path d="M0 76 Q80 60 160 78 T320 70" stroke="#138808" strokeWidth="4" strokeOpacity="0.5" />
        </svg>
      )}

      {key === 'christmas' && (
        <svg viewBox="0 0 320 180" className="absolute inset-0 h-full w-full" fill="none">
          {[48, 92, 148, 210, 266].map((sx, idx) => (
            <circle key={sx} cx={sx} cy={55 + (idx % 3) * 20} r={2.5 + (idx % 2)} fill="#38BDF8" fillOpacity="0.65" />
          ))}
          <polygon points="244,44 247,52 255,52 249,57 251,65 244,60 237,65 239,57 233,52 241,52" fill="#F59E0B" />
        </svg>
      )}

      {/* Universal Animated Layered Horizon Waves */}
      <svg viewBox="0 0 320 72" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-12 w-full">
        <path d="M0,30 C64,12 128,44 192,26 C256,10 288,36 320,24 L320,72 L0,72 Z" fill={wave} fillOpacity="0.16" />
        <path d="M0,44 C80,26 160,54 240,36 C280,28 304,44 320,38 L320,72 L0,72 Z" fill={primary} fillOpacity="0.28" />
      </svg>
    </div>
  );
}

export default ThemePreviewCardVisual;
