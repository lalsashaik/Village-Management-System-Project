import { useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import { FESTIVAL_THEMES } from '../../config/festivalThemes';

function HeaderAnimatedCanvas({ theme }) {
  const canvasRef = useRef(null);
  const activeKey = theme?.key || 'classic';

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined;
    }
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const parent = canvas.parentElement;
    if (!parent) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = parent.clientWidth || 1000;
    let height = parent.clientHeight || 88;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = parent.clientWidth || 1000;
      height = parent.clientHeight || 88;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    let ro = null;
    if (typeof ResizeObserver === 'function') {
      ro = new ResizeObserver(resize);
      ro.observe(parent);
    }
    window.addEventListener('resize', resize);

    const primary = theme?.primaryHex || '#166534';
    const accent = theme?.accentHex || '#F59E0B';

    const items = Array.from({ length: 14 }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (idx % 2 === 0 ? 1 : -1) * (0.25 + Math.random() * 0.35),
      vy: 0.25 + Math.random() * 0.4,
      size: 2.5 + Math.random() * 3,
      phase: idx * 0.8 + Math.random() * 2,
      color: idx % 2 === 0 ? accent : primary,
    }));

    // Miniature header bursts for New Year
    const headerBursts = [];
    const spawnHeaderBurst = (cx, cy, color) => {
      for (let i = 0; i < 14; i += 1) {
        const ang = (Math.PI * 2 * i) / 14;
        const spd = 0.7 + Math.random() * 1.1;
        headerBursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 1,
          color,
        });
      }
    };
    if (activeKey === 'new_year') {
      spawnHeaderBurst(width * 0.14, height * 0.42, '#4F46E5');
      spawnHeaderBurst(width * 0.86, height * 0.42, '#D97706');
    }

    let tick = 0;
    const draw = () => {
      tick += 0.018;
      ctx.clearRect(0, 0, width, height);

      const isFestival = activeKey !== 'classic';

      // Subtle classic gliding micro-birds on classic & daytime headers
      if (activeKey === 'classic' || activeKey === 'sankranthi') {
        const bx = ((tick * 24) % (width + 80)) - 40;
        const by = height * 0.28 + Math.sin(tick * 2) * 3;
        ctx.save();
        ctx.strokeStyle = primary;
        ctx.globalAlpha = 0.32;
        ctx.lineWidth = 1.4;
        ctx.lineCap = 'round';
        [0, 16, 30].forEach((ox, idx) => {
          const flap = Math.sin(tick * 7 + idx) * 2.5;
          ctx.beginPath();
          ctx.moveTo(bx + ox, by + (idx % 2 === 0 ? 0 : 4));
          ctx.quadraticCurveTo(bx + ox + 4, by - 4 + flap, bx + ox + 8, by + (idx % 2 === 0 ? 0 : 4));
          ctx.quadraticCurveTo(bx + ox + 12, by - 4 + flap, bx + ox + 16, by + (idx % 2 === 0 ? 0 : 4));
          ctx.stroke();
        });
        ctx.restore();
      }

      // Header New Year firework pearl blooms & golden wave ribbon
      if (activeKey === 'new_year') {
        if (Math.random() < 0.025 && headerBursts.length < 70) {
          const sideX = Math.random() < 0.5 ? width * (0.08 + Math.random() * 0.16) : width * (0.76 + Math.random() * 0.16);
          spawnHeaderBurst(sideX, height * (0.25 + Math.random() * 0.4), Math.random() < 0.5 ? '#D97706' : '#4F46E5');
        }
        for (let i = headerBursts.length - 1; i >= 0; i -= 1) {
          const b = headerBursts[i];
          b.x += b.vx;
          b.y += b.vy;
          b.vy += 0.02;
          b.life -= 0.018;
          if (b.life <= 0) {
            headerBursts.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.globalAlpha = b.life * 0.72;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(b.x, b.y, 1.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Header Muslim Festival Effects (Hanging Fanoos & Crescent in safe outer zones)
      if (activeKey === 'ramzan' || activeKey === 'bakrid') {
        const lanternX = width < 640 ? [width * 0.14, width * 0.86] : [width * 0.05, width * 0.18, width * 0.82, width * 0.95];
        lanternX.forEach((lx, idx) => {
          const sway = Math.sin(tick * 1.4 + idx) * 0.06;
          ctx.save();
          ctx.translate(lx, 0);
          ctx.rotate(sway);
          ctx.globalAlpha = 0.55;
          ctx.strokeStyle = '#B45309';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, 14 + (idx % 2) * 6);
          ctx.stroke();
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.ellipse(0, 22 + (idx % 2) * 6, 5, 7.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      // Header Deepavali Glowing Diyas along lower strip
      if (activeKey === 'deepavali') {
        const step = width < 640 ? 95 : 140;
        for (let dx = 42; dx < width - 30; dx += step) {
          const flick = 0.8 + 0.2 * Math.sin(tick * 5 + dx);
          const g = ctx.createRadialGradient(dx, height - 10, 0, dx, height - 10, 16 * flick);
          g.addColorStop(0, 'rgba(245,158,11,0.45)');
          g.addColorStop(1, 'rgba(245,158,11,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(dx, height - 10, 16 * flick, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Header Mango-Leaf Toranam Garland
      if (['ugadi', 'sri_rama_navami', 'vinayaka_chavithi', 'vijayadashami'].includes(activeKey)) {
        const gap = width < 640 ? 36 : 48;
        ctx.save();
        ctx.globalAlpha = 0.26;
        for (let lx = 18; lx < width - 16; lx += gap) {
          const sway = Math.sin(tick * 1.5 + lx * 0.05) * 0.14;
          ctx.save();
          ctx.translate(lx, 2);
          ctx.rotate(sway);
          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(4, 5, 3, 11, 0, 14);
          ctx.bezierCurveTo(-3, 11, -4, 5, 0, 0);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // Header Tricolor / Festival Wave Ribbon
      if (['independence_day', 'republic_day', 'gandhi_jayanti'].includes(activeKey)) {
        [
          { y: height * 0.28, col: '#FF9933' },
          { y: height * 0.36, col: '#138808' },
        ].forEach((band, bIdx) => {
          ctx.save();
          ctx.strokeStyle = band.col;
          ctx.globalAlpha = 0.22;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          for (let x = 0; x <= width; x += 16) {
            const y = band.y + Math.sin(x * 0.012 + tick * 1.2 + bIdx) * 4;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        });
      }

      // Floating twinkle / petal / snow particles inside Header
      if (isFestival) {
        items.forEach((p, idx) => {
          p.phase += 0.03;
          p.y += activeKey === 'deepavali' ? -0.25 : 0.28;
          p.x += Math.sin(p.phase) * 0.35;
          if (p.y > height + 8) { p.y = -6; p.x = Math.random() * width; }
          if (p.y < -8) { p.y = height + 6; p.x = Math.random() * width; }

          ctx.save();
          ctx.globalAlpha = 0.28 + 0.28 * Math.abs(Math.sin(p.phase));
          ctx.fillStyle = activeKey === 'christmas' ? '#38BDF8' : idx % 2 === 0 ? accent : primary;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });
      }

      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [activeKey, theme?.primaryHex, theme?.accentHex]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

/**
 * Clean, dignified motion-graphics overlay for Headers & Home Gateway.
 * Renders scaled live festival animations right inside Headers as well as subtle
 * architectural rotating filigree rings behind the Gateway emblem.
 */
export function FestivalThemeDecor({ theme = FESTIVAL_THEMES.classic, variant = 'header' }) {
  const active = theme || FESTIVAL_THEMES.classic;
  const isFestival = Boolean(active.key && active.key !== 'classic');

  if (variant === 'gateway') {
    if (!isFestival) return null;

    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute left-1/2 top-2 h-44 w-44 -translate-x-1/2 rounded-full opacity-35 blur-3xl vms-fest-halo sm:h-56 sm:w-56"
          style={{
            background: `radial-gradient(circle, ${active.accentHex}88 0%, ${active.primaryHex}40 58%, transparent 100%)`,
          }}
        />
        <div
          className="absolute left-1/2 top-1 hidden h-28 w-28 -translate-x-1/2 rounded-full border border-dashed opacity-28 vms-fest-spin sm:block sm:h-36 sm:w-36"
          style={{ borderColor: active.accentHex }}
        />
      </div>
    );
  }

  // Header / Sidebar Live Animated Canvas + Glossy Light Sweep
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        className="absolute inset-0 opacity-28 vms-fest-shimmer"
        style={{
          background: `linear-gradient(110deg, transparent 15%, ${active.accentHex}34 46%, ${active.primaryHex}24 56%, transparent 86%)`,
          backgroundSize: '220% 100%',
        }}
      />
      <HeaderAnimatedCanvas theme={active} />
      {isFestival && (
        <div
          className="absolute inset-x-0 bottom-0 h-[2px] opacity-75"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${active.accentHex} 50%, transparent 100%)`,
          }}
        />
      )}
    </div>
  );
}

/**
 * Clean Official Festival Greeting Ribbon Strip (greeting text only — no thumbnail or extra motto pill).
 */
export function FestivalGreetingBanner({ theme = FESTIVAL_THEMES.classic, isTelugu = false }) {
  const active = theme || FESTIVAL_THEMES.classic;
  if (!active || active.key === 'classic') return null;

  const text = isTelugu ? active.greetingTe || active.greetingEn : active.greetingEn;
  if (!text) return null;

  return (
    <div
      className={`relative z-20 overflow-hidden px-3 py-1.5 text-center text-[11px] font-semibold tracking-wide shadow-sm sm:text-xs ${
        active.bannerBgClass || 'bg-amber-600 text-white'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30 vms-fest-shimmer"
        style={{
          background: 'linear-gradient(110deg, transparent 22%, rgba(255,255,255,0.48) 50%, transparent 78%)',
          backgroundSize: '200% 100%',
        }}
      />

      <div className="relative flex items-center justify-center gap-2">
        <Sparkles className="hidden h-3.5 w-3.5 shrink-0 vms-fest-twinkle sm:inline-block" />
        <span className="leading-snug">{text}</span>
        <Sparkles
          className="hidden h-3.5 w-3.5 shrink-0 vms-fest-twinkle sm:inline-block"
          style={{ animationDelay: '0.6s' }}
        />
      </div>
    </div>
  );
}

export default FestivalThemeDecor;
