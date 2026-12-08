/* Small hand-drawn style graphics that echo the logo's lettering. Decorative only. */

export function Sparkle({ size = 24, color = 'currentColor', className = '', style }) {
  return (
    <svg className={`decor ${className}`} style={style} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 0c.9 6.2 5.8 11.1 12 12-6.2.9-11.1 5.8-12 12-.9-6.2-5.8-11.1-12-12C6.2 11.1 11.1 6.2 12 0z" fill={color} />
    </svg>
  );
}

export function HeartDoodle({ size = 28, color = 'currentColor', className = '', style }) {
  return (
    <svg className={`decor ${className}`} style={style} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path
        d="M16 27.5S4 20.4 4 11.9C4 7.8 7 5 10.5 5c2.4 0 4.3 1.3 5.5 3.3C17.2 6.3 19.1 5 21.5 5 25 5 28 7.8 28 11.9c0 8.5-12 15.6-12 15.6z"
        fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
      />
    </svg>
  );
}

export function Squiggle({ color = 'currentColor', className = '' }) {
  return (
    <svg className={`squiggle ${className}`} viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 10 C 30 2, 50 14, 80 8 S 130 2, 160 9 S 190 12, 198 6" fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function Wave({ fill = '#FFF7F3', flip = false, className = '' }) {
  return (
    <svg className={`wave ${className}`} style={flip ? { transform: 'rotate(180deg)' } : undefined} viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 30 C 240 70, 480 -10, 720 28 S 1200 66, 1440 24 V60 H0z" fill={fill} />
    </svg>
  );
}

export function GiftBox({ size = 120, className = '' }) {
  return (
    <svg className={`decor ${className}`} width={size} height={size} viewBox="0 0 120 120" aria-hidden="true">
      <rect x="18" y="52" width="84" height="56" rx="8" fill="#fff" />
      <rect x="12" y="36" width="96" height="22" rx="6" fill="#FFE1DD" />
      <rect x="53" y="36" width="14" height="72" fill="#FA5B56" />
      <path d="M60 36c-6-14-24-20-28-10-3 8 12 10 28 10z" fill="none" stroke="#FA5B56" strokeWidth="5" strokeLinejoin="round" />
      <path d="M60 36c6-14 24-20 28-10 3 8-12 10-28 10z" fill="none" stroke="#FA5B56" strokeWidth="5" strokeLinejoin="round" />
    </svg>
  );
}

/* Floating sparkles and hearts placed around a section. */
export function Confetti({ light = false }) {
  const c1 = light ? 'rgba(255,255,255,.9)' : '#FA5B56';
  const c2 = light ? 'rgba(255,255,255,.6)' : '#FFB4A8';
  return (
    <div className="confetti" aria-hidden="true">
      <Sparkle size={18} color={c1} className="cf cf-1" />
      <Sparkle size={12} color={c2} className="cf cf-2" />
      <HeartDoodle size={22} color={c1} className="cf cf-3" />
      <Sparkle size={14} color={c1} className="cf cf-4" />
      <HeartDoodle size={16} color={c2} className="cf cf-5" />
      <Sparkle size={10} color={c2} className="cf cf-6" />
    </div>
  );
}
