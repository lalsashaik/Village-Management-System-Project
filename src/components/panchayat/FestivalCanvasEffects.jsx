import { useEffect, useRef } from 'react';

const FESTIVAL_CANVAS_PROFILES = {
  sankranthi: {
    mode: 'sankranthi_scene',
    colors: ['#EA580C', '#F59E0B', '#16A34A', '#E11D48', '#0284C7'],
    count: 24,
  },
  ugadi: {
    mode: 'toranam_petals',
    colors: ['#22C55E', '#FACC15', '#F59E0B', '#15803D'],
    count: 30,
  },
  maha_shivaratri: {
    mode: 'cosmos_crescent',
    colors: ['#818CF8', '#C4B5FD', '#FDE68A', '#FFFFFF'],
    count: 34,
    crescent: true,
    auraColor: '#6366F1',
  },
  holi: {
    mode: 'gulal_aurora',
    colors: ['#EC4899', '#F59E0B', '#06B6D4', '#10B981', '#8B5CF6', '#F43F5E'],
    count: 32,
  },
  sri_rama_navami: {
    mode: 'floral_garland',
    colors: ['#FB923C', '#FACC15', '#22C55E', '#FEF08A'],
    count: 30,
  },
  hanuman_jayanti: {
    mode: 'saffron_petals',
    colors: ['#EA580C', '#F97316', '#FACC15', '#FEF08A'],
    count: 30,
  },
  raksha_bandhan: {
    mode: 'silk_petals',
    colors: ['#F43F5E', '#EC4899', '#F59E0B', '#FEF08A'],
    count: 28,
  },
  krishna_janmashtami: {
    mode: 'peacock_starlight',
    colors: ['#2DD4BF', '#3B82F6', '#FACC15', '#14B8A6'],
    count: 34,
  },
  vinayaka_chavithi: {
    mode: 'floral_garland',
    colors: ['#F59E0B', '#EA580C', '#22C55E', '#FEF08A'],
    count: 30,
  },
  vijayadashami: {
    mode: 'saffron_petals',
    colors: ['#F59E0B', '#DC2626', '#FACC15', '#16A34A'],
    count: 30,
  },
  deepavali: {
    mode: 'diya_lanterns',
    colors: ['#F59E0B', '#FBBF24', '#EA580C', '#FEF08A'],
    count: 24,
  },
  ramzan: {
    mode: 'eid_lanterns',
    colors: ['#FBBF24', '#10B981', '#FDE68A', '#0D9488'],
    count: 28,
  },
  bakrid: {
    mode: 'eid_lanterns',
    colors: ['#F59E0B', '#047857', '#FDE68A', '#14B8A6'],
    count: 26,
  },
  christmas: {
    mode: 'winter_snow',
    colors: ['#FFFFFF', '#E0F2FE', '#BAE6FD', '#FDE047'],
    count: 42,
  },
  good_friday: {
    mode: 'peace_rays',
    colors: ['#C4B5FD', '#FDE68A', '#FFFFFF', '#A78BFA'],
    count: 24,
  },
  new_year: {
    mode: 'new_year_celebration',
    colors: ['#D97706', '#4F46E5', '#0284C7', '#DB2777', '#F59E0B'],
    count: 32,
  },
  republic_day: {
    mode: 'tricolor_waves',
    colors: ['#FF9933', '#FFFFFF', '#138808', '#1D4ED8'],
    count: 34,
  },
  independence_day: {
    mode: 'tricolor_waves',
    colors: ['#FF9933', '#FFFFFF', '#138808', '#1E3A8A'],
    count: 34,
  },
  gandhi_jayanti: {
    mode: 'peace_tricolor',
    colors: ['#FF9933', '#16A34A', '#CBD5E1', '#F59E0B'],
    count: 24,
  },
  international_yoga_day: {
    mode: 'yoga_sunrise',
    colors: ['#0F766E', '#06B6D4', '#F59E0B', '#FEF08A'],
    count: 26,
  },
  ap_formation_day: {
    mode: 'ap_heritage_waves',
    colors: ['#16A34A', '#FACC15', '#0D9488', '#FEF08A'],
    count: 30,
  },
};

function drawSoftHalo(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(0.45, `${color}55`);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFourPointStar(ctx, x, y, radius, color, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius * 2.1);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.4, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(x, y - radius * 1.45);
  ctx.quadraticCurveTo(x + radius * 0.16, y - radius * 0.16, x + radius * 1.45, y);
  ctx.quadraticCurveTo(x + radius * 0.16, y + radius * 0.16, x, y + radius * 1.45);
  ctx.quadraticCurveTo(x - radius * 0.16, y + radius * 0.16, x - radius * 1.45, y);
  ctx.quadraticCurveTo(x - radius * 0.16, y - radius * 0.16, x, y - radius * 1.45);
  ctx.fill();
  ctx.restore();
}

function drawFlowingSilkWave(ctx, width, baseY, amp, freq, phase, color, lineWidth, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const grad = ctx.createLinearGradient(0, baseY - amp, width, baseY + amp);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.2, color);
  grad.addColorStop(0.8, color);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let x = 0; x <= width; x += 12) {
    const y = baseY + Math.sin(x * freq + phase) * amp + Math.cos(x * freq * 0.5 - phase * 0.7) * (amp * 0.45);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawKite(ctx, kite) {
  ctx.save();
  ctx.translate(kite.x, kite.y);
  ctx.rotate(kite.tilt + Math.sin(kite.phase) * 0.08);
  ctx.globalAlpha = kite.alpha;

  const s = kite.size;
  ctx.fillStyle = kite.color;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.15);
  ctx.lineTo(s * 0.85, 0);
  ctx.lineTo(0, s * 1.25);
  ctx.lineTo(-s * 0.85, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -s * 1.15);
  ctx.lineTo(0, s * 1.25);
  ctx.moveTo(-s * 0.85, 0);
  ctx.quadraticCurveTo(0, -s * 0.25, s * 0.85, 0);
  ctx.stroke();

  ctx.strokeStyle = kite.tailColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, s * 1.25);
  ctx.bezierCurveTo(
    Math.sin(kite.phase * 1.5) * 15,
    s * 1.9,
    Math.cos(kite.phase * 1.5) * 16,
    s * 2.5,
    Math.sin(kite.phase * 2) * 12,
    s * 3.1
  );
  ctx.stroke();
  ctx.restore();
}

function drawSkyLantern(ctx, lantern) {
  const { x, y, size, alpha, phase, color } = lantern;
  const flicker = 0.85 + 0.15 * Math.sin(phase * 3);
  drawSoftHalo(ctx, x, y, size * 2.5, color, alpha * 0.42 * flicker);

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(phase) * 0.05);
  ctx.globalAlpha = alpha * 0.88;

  const w = size * 0.72;
  const h = size;
  const bodyGrad = ctx.createLinearGradient(0, -h * 0.65, 0, h * 0.55);
  bodyGrad.addColorStop(0, '#EA580C');
  bodyGrad.addColorStop(0.55, '#F59E0B');
  bodyGrad.addColorStop(1, '#FEF08A');

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.7);
  ctx.bezierCurveTo(w, -h * 0.65, w * 0.92, h * 0.15, w * 0.48, h * 0.55);
  ctx.lineTo(-w * 0.48, h * 0.55);
  ctx.bezierCurveTo(-w * 0.92, h * 0.15, -w, -h * 0.65, 0, -h * 0.7);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.arc(0, h * 0.24, size * 0.18 * flicker, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEightPointStar(ctx, x, y, r, color, alpha) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = `${color}38`;
  ctx.lineWidth = 1.25;
  for (let pass = 0; pass < 2; pass += 1) {
    ctx.save();
    ctx.rotate((pass * Math.PI) / 4);
    ctx.beginPath();
    ctx.rect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawHangingFanoos(ctx, x, chainLen, size, color, accentColor, swayAngle, alpha) {
  ctx.save();
  ctx.translate(x, 0);
  ctx.rotate(swayAngle);
  ctx.globalAlpha = alpha;

  // Slender golden chain from top
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, chainLen);
  ctx.stroke();

  // Soft warm ambient aura
  drawSoftHalo(ctx, 0, chainLen + size * 0.65, size * 1.85, '#F59E0B', alpha * 0.42);

  // Brass Fanoos spire + dome
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, chainLen - 2);
  ctx.quadraticCurveTo(size * 0.35, chainLen + size * 0.25, size * 0.44, chainLen + size * 0.42);
  ctx.lineTo(-size * 0.44, chainLen + size * 0.42);
  ctx.quadraticCurveTo(-size * 0.35, chainLen + size * 0.25, 0, chainLen - 2);
  ctx.closePath();
  ctx.fill();

  // Ornate faceted glass body
  const bodyTop = chainLen + size * 0.42;
  const bodyBot = chainLen + size * 1.15;
  const grad = ctx.createLinearGradient(0, bodyTop, 0, bodyBot);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.55, '#F59E0B');
  grad.addColorStop(1, accentColor || '#065F46');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-size * 0.42, bodyTop);
  ctx.lineTo(size * 0.42, bodyTop);
  ctx.lineTo(size * 0.26, bodyBot);
  ctx.lineTo(-size * 0.26, bodyBot);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Tapered bottom finial
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-size * 0.26, bodyBot);
  ctx.lineTo(size * 0.26, bodyBot);
  ctx.lineTo(0, bodyBot + size * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawGlowingCrescent(ctx, cx, cy, r, color, tick) {
  drawSoftHalo(ctx, cx, cy, r * 2.5, color, 0.3 + 0.08 * Math.sin(tick * 1.4));
  // Clean geometric crescent without destructive destination-out erasing
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, -Math.PI * 0.68, Math.PI * 0.68, true);
  ctx.quadraticCurveTo(cx + r * 0.15, cy, cx + Math.cos(-Math.PI * 0.68) * r, cy + Math.sin(-Math.PI * 0.68) * r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  drawFourPointStar(ctx, cx + r * 0.56, cy - r * 0.12, r * 0.22, '#F59E0B', 0.9);
}

function drawPetal(ctx, p) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rot);
  ctx.globalAlpha = p.alpha * 0.72;
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(0, -p.size);
  ctx.bezierCurveTo(p.size * 0.85, -p.size * 0.4, p.size * 0.75, p.size * 0.8, 0, p.size);
  ctx.bezierCurveTo(-p.size * 0.75, p.size * 0.8, -p.size * 0.85, -p.size * 0.4, 0, -p.size);
  ctx.fill();
  ctx.restore();
}

/**
 * Pure 60fps HTML5 Canvas Creative Festival Scene Engine.
 * Draws animated silk aurora waves, glowing lanterns, kites, pranic rings,
 * peacock shimmer, snowfall, crescent moons, tricolor ribbons & floral petals —
 * zero static backdrop photos and zero cracker sticks.
 */
export function FestivalCanvasEffects({ themeKey = 'classic' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const profile = FESTIVAL_CANVAS_PROFILES[themeKey];
    if (!profile) return undefined;
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return undefined;
    }

    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const pickColor = () => profile.colors[Math.floor(Math.random() * profile.colors.length)];
    const isMobile = width < 640;
    const count = isMobile ? Math.max(10, Math.round(profile.count * 0.55)) : profile.count;

    const particles = Array.from({ length: count }, (_, idx) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.7,
      vy:
        profile.mode === 'diya_lanterns' || profile.mode === 'eid_lanterns'
          ? -(0.35 + Math.random() * 0.45)
          : 0.35 + Math.random() * 0.85,
      size:
        profile.mode === 'diya_lanterns' || profile.mode === 'eid_lanterns'
          ? isMobile ? 11 + Math.random() * 6 : 14 + Math.random() * 10
          : profile.mode === 'gulal_aurora'
          ? 26 + Math.random() * 34
          : profile.mode === 'winter_snow'
          ? 2 + Math.random() * 3.4
          : 3.8 + Math.random() * 4.2,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.035,
      alpha: 0.25 + Math.random() * 0.45,
      phase: idx * 0.7 + Math.random() * 3,
      color: pickColor(),
    }));

    const kites =
      profile.mode === 'sankranthi_scene'
        ? Array.from({ length: isMobile ? 4 : 6 }, (_, idx) => ({
            x: Math.random() * width,
            y: height * (0.1 + Math.random() * 0.38),
            vx: 0.35 + Math.random() * 0.45,
            vy: -0.08 - Math.random() * 0.14,
            size: isMobile ? 9 + Math.random() * 4 : 12 + Math.random() * 6,
            tilt: -0.3 + Math.random() * 0.6,
            phase: idx * 1.3,
            alpha: 0.56 + Math.random() * 0.24,
            color: pickColor(),
            tailColor: pickColor(),
          }))
        : [];

    // Artistic pearl-trail aerial firework shells & bursts (New Year Celebration)
    const rockets = [];
    const bursts = [];

    const spawnFireworkBloom = (cx, cy, primaryColor) => {
      const secondaryColor = pickColor();
      const outerCount = isMobile ? 20 : 28;
      for (let i = 0; i < outerCount; i += 1) {
        const angle = (Math.PI * 2 * i) / outerCount + (Math.random() - 0.5) * 0.12;
        const speed = 1.6 + Math.random() * 2.4;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          trail: [{ x: cx, y: cy }],
          life: 1,
          decay: 0.013 + Math.random() * 0.008,
          size: isMobile ? 2.1 : 2.6,
          color: i % 3 === 0 ? secondaryColor : primaryColor,
        });
      }
      const innerCount = isMobile ? 10 : 14;
      for (let j = 0; j < innerCount; j += 1) {
        const angle = (Math.PI * 2 * j) / innerCount + 0.18;
        const speed = 0.75 + Math.random() * 1.1;
        bursts.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          trail: [{ x: cx, y: cy }],
          life: 0.92,
          decay: 0.017 + Math.random() * 0.008,
          size: 2.0,
          color: '#F59E0B',
        });
      }
    };

    const launchNewYearShell = (side) => {
      const xBand =
        side === 'left'
          ? width * (0.08 + Math.random() * 0.24)
          : side === 'right'
            ? width * (0.68 + Math.random() * 0.24)
            : width * (0.14 + Math.random() * 0.72);
      rockets.push({
        x: xBand,
        y: height * 0.94,
        vx: (Math.random() - 0.5) * 0.9,
        vy: -(6.2 + Math.random() * 2.8),
        targetY: height * (0.13 + Math.random() * 0.24),
        trail: [{ x: xBand, y: height * 0.94 }],
        color: pickColor(),
      });
    };

    if (profile.mode === 'new_year_celebration') {
      spawnFireworkBloom(width * 0.2, height * 0.22, '#D97706');
      spawnFireworkBloom(width * 0.8, height * 0.19, '#4F46E5');
      launchNewYearShell('left');
    }

    let tick = 0;

    const animate = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, width, height);

      // 1. Dynamic Creative Flowing Silk Aurora Waves matched to Theme
      if (profile.mode === 'new_year_celebration') {
        drawFlowingSilkWave(ctx, width, height * 0.24, 32, 0.0045, tick * 1.05, '#4F46E5', 3.8, 0.22);
        drawFlowingSilkWave(ctx, width, height * 0.30, 26, 0.0055, tick * 0.88 + 1.5, '#F59E0B', 3.2, 0.28);
        drawFlowingSilkWave(ctx, width, height * 0.78, 30, 0.004, -tick * 0.85, '#06B6D4', 3.8, 0.22);
        drawFlowingSilkWave(ctx, width, height * 0.83, 22, 0.006, tick * 0.7 + 2.2, '#DB2777', 2.4, 0.18);

        if (Math.random() < (isMobile ? 0.022 : 0.036) && rockets.length < 3 && bursts.length < 180) {
          launchNewYearShell(Math.random() < 0.5 ? 'left' : 'right');
        }

        for (let i = rockets.length - 1; i >= 0; i -= 1) {
          const r = rockets[i];
          r.x += r.vx;
          r.y += r.vy;
          r.vy += 0.055;
          r.trail.push({ x: r.x, y: r.y });
          if (r.trail.length > 7) r.trail.shift();

          r.trail.forEach((pt, idx) => {
            const frac = (idx + 1) / r.trail.length;
            drawSoftHalo(ctx, pt.x, pt.y, 4 * frac, r.color, 0.55 * frac);
          });
          drawFourPointStar(ctx, r.x, r.y, 3.6, r.color, 0.9);

          if (r.y <= r.targetY || r.vy >= -0.9) {
            spawnFireworkBloom(r.x, r.y, r.color);
            rockets.splice(i, 1);
          }
        }

        for (let i = bursts.length - 1; i >= 0; i -= 1) {
          const b = bursts[i];
          b.vx *= 0.978;
          b.vy = b.vy * 0.978 + 0.034;
          b.x += b.vx;
          b.y += b.vy;
          b.life -= b.decay;
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 5) b.trail.shift();

          if (b.life <= 0) {
            bursts.splice(i, 1);
            continue;
          }

          b.trail.forEach((pt, idx) => {
            const frac = ((idx + 1) / b.trail.length) * Math.max(0, b.life);
            ctx.save();
            ctx.globalAlpha = frac * 0.72;
            ctx.fillStyle = b.color;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, b.size * (0.45 + 0.55 * (idx / b.trail.length)), 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });

          if (b.life > 0.3) {
            drawSoftHalo(ctx, b.x, b.y, b.size * 2.8, b.color, b.life * 0.5);
          }
        }
      } else if (profile.mode === 'tricolor_waves' || profile.mode === 'peace_tricolor') {
        drawFlowingSilkWave(ctx, width, height * 0.18, 22, 0.0045, tick * 0.9, '#FF9933', 4, 0.24);
        drawFlowingSilkWave(ctx, width, height * 0.21, 22, 0.0045, tick * 0.9 + 0.15, '#FFFFFF', 3, 0.32);
        drawFlowingSilkWave(ctx, width, height * 0.24, 22, 0.0045, tick * 0.9 + 0.3, '#138808', 4, 0.24);
      } else if (profile.mode === 'yoga_sunrise') {
        const cx = width * 0.5;
        const cy = height * 0.52;
        for (let rIdx = 0; rIdx < 3; rIdx += 1) {
          const rad = 110 + ((tick * 28 + rIdx * 95) % 270);
          const a = Math.max(0, 0.22 * (1 - (rad - 110) / 270));
          ctx.save();
          ctx.strokeStyle = rIdx % 2 === 0 ? '#0F766E' : '#F59E0B';
          ctx.globalAlpha = a;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (profile.mode === 'ap_heritage_waves') {
        drawFlowingSilkWave(ctx, width, height * 0.76, 26, 0.005, tick * 0.85, '#16A34A', 3.5, 0.22);
        drawFlowingSilkWave(ctx, width, height * 0.80, 22, 0.006, tick * 0.7 + 1.1, '#FACC15', 3, 0.24);
      } else if (profile.mode === 'toranam_petals') {
        // Gentle swaying green & gold mango-leaf toranam festoon at top horizon
        drawFlowingSilkWave(ctx, width, height * 0.085, 8, 0.014, tick * 0.55, '#15803D', 2.4, 0.28);
        drawFlowingSilkWave(ctx, width, height * 0.095, 7, 0.014, tick * 0.55 + 0.5, '#EAB308', 1.8, 0.25);
        const leafSpacing = isMobile ? 42 : 54;
        for (let lx = 24; lx < width - 20; lx += leafSpacing) {
          const ly = height * 0.088 + Math.sin(lx * 0.014 + tick * 0.55) * 8;
          const sway = Math.sin(tick * 1.4 + lx * 0.04) * 0.14;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(sway);
          ctx.globalAlpha = 0.34;
          ctx.fillStyle = '#15803D';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(6, 7, 5, 16, 0, 21);
          ctx.bezierCurveTo(-5, 16, -6, 7, 0, 0);
          ctx.fill();
          if (Math.round(lx / leafSpacing) % 3 === 0) {
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.arc(0, 4, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      } else if (profile.mode === 'diya_lanterns') {
        // Warm flickering earthen Diya flame glows along the bottom wave horizon
        const diyaStep = isMobile ? 76 : 108;
        for (let dx = 48; dx < width - 30; dx += diyaStep) {
          const dy = height - 54 + Math.sin(dx * 0.008) * 14;
          const flick = 0.8 + 0.2 * Math.sin(tick * 4.5 + dx * 0.05);
          drawSoftHalo(ctx, dx, dy, 26 * flick, '#F59E0B', 0.28 * flick);
          ctx.save();
          ctx.globalAlpha = 0.45 * flick;
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.ellipse(dx, dy, 3.5, 6 * flick, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      } else if (profile.mode === 'sankranthi_scene') {
        drawFlowingSilkWave(ctx, width, height * 0.81, 20, 0.005, tick * 0.8, '#EA580C', 3, 0.18);
        drawFlowingSilkWave(ctx, width, height * 0.84, 18, 0.006, -tick * 0.7, '#F59E0B', 2.5, 0.18);
      } else if (profile.mode === 'peacock_starlight') {
        drawFlowingSilkWave(ctx, width, height * 0.78, 22, 0.0055, tick * 0.9, '#2DD4BF', 3, 0.22);
        drawFlowingSilkWave(ctx, width, height * 0.82, 18, 0.007, tick * 0.75 + 1.2, '#3B82F6', 2.5, 0.20);
      }

      // 2. Authentic Hanging Moroccan Fanoos Lanterns + Glowing Crescent + 8-Point Stars (Ramzan / Bakrid)
      if (profile.mode === 'eid_lanterns') {
        const eidGold = '#D97706';
        const eidEmerald = '#065F46';
        const fanoosPositions = isMobile
          ? [
              { x: width * 0.11, len: 56, sz: 18, spd: 1.1, ph: 0 },
              { x: width * 0.24, len: 84, sz: 14, spd: 0.9, ph: 1.2 },
              { x: width * 0.88, len: 64, sz: 17, spd: 1.0, ph: 2.1 },
            ]
          : [
              { x: width * 0.07, len: 68, sz: 22, spd: 1.05, ph: 0 },
              { x: width * 0.14, len: 108, sz: 17, spd: 0.85, ph: 1.1 },
              { x: width * 0.21, len: 52, sz: 15, spd: 1.2, ph: 2.2 },
              { x: width * 0.79, len: 56, sz: 15, spd: 1.15, ph: 0.6 },
              { x: width * 0.86, len: 112, sz: 18, spd: 0.9, ph: 1.9 },
              { x: width * 0.93, len: 74, sz: 22, spd: 1.0, ph: 2.8 },
            ];
        fanoosPositions.forEach((f) => {
          drawHangingFanoos(
            ctx,
            f.x,
            f.len,
            f.sz,
            eidGold,
            eidEmerald,
            Math.sin(tick * f.spd + f.ph) * 0.055,
            0.84
          );
        });
        drawFlowingSilkWave(ctx, width, height * 0.81, 20, 0.005, tick * 0.65, '#065F46', 3, 0.2);
        drawFlowingSilkWave(ctx, width, height * 0.84, 16, 0.006, -tick * 0.55, '#D97706', 2.4, 0.22);
      }

      // Crescent Moon Crest (Maha Shivaratri & Eid)
      if (profile.crescent || profile.mode === 'eid_lanterns') {
        drawGlowingCrescent(
          ctx,
          isMobile ? width * 0.74 : width * 0.72,
          isMobile ? height * 0.2 : height * 0.22,
          isMobile ? 20 : 28,
          '#F59E0B',
          tick
        );
      }

      // 3. Peaceful Rising Sankranthi Diamond Kites
      kites.forEach((kite) => {
        kite.phase += 0.036;
        kite.x += kite.vx + Math.sin(tick * 0.7 + kite.phase) * 0.22;
        kite.y += kite.vy + Math.cos(tick * 1.0 + kite.phase) * 0.2;
        if (kite.x > width + 50 || kite.y < -60) {
          kite.x = -40;
          kite.y = height * (0.14 + Math.random() * 0.36);
        }
        drawKite(ctx, kite);
      });

      // 4. Particles tuned per festival mood
      particles.forEach((p, idx) => {
        p.phase += 0.022;
        p.rot += p.vRot;

        if (profile.mode === 'diya_lanterns') {
          p.y += p.vy;
          p.x += Math.sin(p.phase * 0.7) * 0.35;
          if (p.y < -40) {
            p.y = height + 36;
            p.x = Math.random() * width;
          }
          drawSkyLantern(ctx, p);
          return;
        }

        if (profile.mode === 'eid_lanterns') {
          p.y -= 0.18;
          p.x += Math.sin(p.phase * 0.6) * 0.18;
          if (p.y < -16) {
            p.y = height + 16;
            p.x = Math.random() * width;
          }
          const twinkle = 0.32 + 0.52 * Math.abs(Math.sin(p.phase));
          if (idx % 3 === 0) {
            drawEightPointStar(ctx, p.x, p.y, 6 + twinkle * 3, p.color, p.alpha * twinkle);
          } else {
            drawFourPointStar(ctx, p.x, p.y, 2.5 + twinkle * 1.8, '#F59E0B', p.alpha * twinkle);
          }
          return;
        }

        if (profile.mode === 'new_year_celebration') {
          if (idx % 3 === 0) {
            p.y -= 0.38;
            p.x += Math.sin(p.phase * 0.7) * 0.3;
            if (p.y < -25) {
              p.y = height + 20;
              p.x = Math.random() * width;
            }
            drawSoftHalo(ctx, p.x, p.y, 13 + Math.sin(p.phase) * 3, p.color, 0.24 + 0.12 * Math.sin(p.phase));
          } else if (idx % 3 === 1) {
            p.y -= 0.22;
            p.x += Math.sin(p.phase * 0.8) * 0.25;
            if (p.y < -15) {
              p.y = height + 15;
              p.x = Math.random() * width;
            }
            const gleam = 0.3 + 0.55 * Math.abs(Math.sin(p.phase * 1.5));
            drawFourPointStar(ctx, p.x, p.y, 2.8 + gleam * 1.8, p.color, p.alpha * gleam);
          } else {
            p.y += p.vy * 0.65;
            p.x += Math.sin(p.phase) * 0.75;
            if (p.y > height + 20) {
              p.y = -15;
              p.x = Math.random() * width;
            }
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.globalAlpha = p.alpha * 0.68;
            ctx.fillStyle = p.color;
            const wave = 0.5 + 0.5 * Math.abs(Math.cos(p.phase * 2));
            ctx.fillRect(-p.size * 0.85, (-p.size * 0.3) * wave, p.size * 1.7, p.size * 0.6 * wave);
            ctx.restore();
          }
          return;
        }

        if (profile.mode === 'gulal_aurora') {
          p.x += p.vx + Math.sin(p.phase) * 0.4;
          p.y += Math.cos(p.phase * 0.7) * 0.3 + 0.25;
          if (p.y > height + 40) p.y = -35;
          if (p.x > width + 40) p.x = -35;
          if (p.x < -40) p.x = width + 35;
          drawSoftHalo(ctx, p.x, p.y, p.size, p.color, 0.2);
          return;
        }

        if (profile.mode === 'winter_snow') {
          p.y += p.vy * 0.8;
          p.x += Math.sin(p.phase) * 0.6;
          if (p.y > height + 16) {
            p.y = -14;
            p.x = Math.random() * width;
          }
          if (idx % 4 === 0) {
            drawFourPointStar(ctx, p.x, p.y, p.size * 1.15, p.color, p.alpha * 0.75);
          } else {
            drawSoftHalo(ctx, p.x, p.y, p.size * 2.1, p.color, p.alpha * 0.65);
          }
          return;
        }

        if (
          profile.mode === 'cosmos_crescent' ||
          profile.mode === 'eid_lanterns' ||
          profile.mode === 'peacock_starlight' ||
          profile.mode === 'peace_rays' ||
          profile.mode === 'yoga_sunrise'
        ) {
          p.y -= 0.16;
          p.x += Math.sin(p.phase * 0.6) * 0.15;
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          const twinkle = 0.28 + 0.52 * Math.abs(Math.sin(p.phase));
          drawFourPointStar(ctx, p.x, p.y, p.size * 0.45 + twinkle * 1.8, p.color, p.alpha * twinkle);
          return;
        }

        if (profile.mode === 'sankranthi_scene') {
          p.y -= 0.28;
          p.x += Math.sin(p.phase) * 0.35;
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          drawFourPointStar(ctx, p.x, p.y, 2.2 + Math.sin(p.phase) * 0.7, '#EA580C', 0.3 + 0.16 * Math.sin(p.phase));
          return;
        }

        // Petals & Tricolor ribbons
        p.y += Math.abs(p.vy) * 0.75 + 0.3;
        p.x += Math.sin(p.phase) * 0.8;
        if (p.y > height + 20) {
          p.y = -16;
          p.x = Math.random() * width;
        }

        if (profile.mode === 'tricolor_waves' || profile.mode === 'peace_tricolor') {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = p.alpha * 0.72;
          ctx.fillStyle = p.color;
          const flutter = 0.55 + 0.45 * Math.abs(Math.cos(p.phase * 2));
          ctx.fillRect(-p.size * 0.75, (-p.size * 0.35) * flutter, p.size * 1.5, p.size * 0.7 * flutter);
          ctx.restore();
        } else {
          drawPetal(ctx, p);
        }
      });

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [themeKey]);

  if (!FESTIVAL_CANVAS_PROFILES[themeKey]) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] h-full w-full"
    />
  );
}

export default FestivalCanvasEffects;
