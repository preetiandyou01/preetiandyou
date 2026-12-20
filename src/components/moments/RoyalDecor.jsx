// Decorations of a royal theme, drawn on top of its background and behind the gift's content:
// gold frames, a Mughal arch with vines, filigree corners, a crown, and burgundy flowers.
// `contained` draws inside a card (theme pickers) instead of over the whole screen.

function Corner({ className }) {
  return (
    <svg className={`rd-corner ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M6 94 V30 C6 16 16 6 30 6 H94" />
        <path d="M16 94 V36 C16 24 24 16 36 16 H94" opacity=".6" />
        <path d="M30 30 C44 26 52 34 48 46 C44 56 32 52 34 42 C36 34 46 36 44 42" />
        <path d="M58 16 C66 24 76 22 82 16 M16 58 C24 66 22 76 16 82" />
      </g>
      <circle cx="30" cy="30" r="5" fill="currentColor" />
      <circle cx="94" cy="6" r="3" fill="currentColor" /><circle cx="6" cy="94" r="3" fill="currentColor" />
    </svg>
  );
}

function Crown() {
  return (
    <svg className="rd-crown" viewBox="0 0 120 80" aria-hidden="true">
      <path d="M10 66 L18 22 L40 46 L60 10 L80 46 L102 22 L110 66 Z" fill="currentColor" />
      <rect x="10" y="64" width="100" height="10" rx="3" fill="currentColor" />
      <circle cx="18" cy="20" r="6" fill="currentColor" /><circle cx="60" cy="8" r="7" fill="currentColor" /><circle cx="102" cy="20" r="6" fill="currentColor" />
      <circle cx="60" cy="50" r="7" fill="#b3202c" /><circle cx="36" cy="56" r="4" fill="#1f6f8b" /><circle cx="84" cy="56" r="4" fill="#1f6f8b" />
    </svg>
  );
}

/** A cluster of burgundy flowers with gold buds, for two corners. */
function Flowers({ className }) {
  const petal = (cx, cy, r, rot) => (
    <g transform={`rotate(${rot} ${cx} ${cy})`}>
      {[0, 72, 144, 216, 288].map((a) => (
        <ellipse key={a} cx={cx} cy={cy - r * 0.55} rx={r * 0.42} ry={r * 0.62} transform={`rotate(${a} ${cx} ${cy})`} />
      ))}
    </g>
  );
  return (
    <svg className={`rd-flowers ${className}`} viewBox="0 0 160 160" aria-hidden="true">
      <g fill="#7a1028" opacity=".95">{petal(110, 50, 34, 10)}</g>
      <g fill="#9b1b34">{petal(110, 50, 22, 40)}</g>
      <circle cx="110" cy="50" r="8" fill="#e2bc5c" />
      <g fill="#7a1028" opacity=".9">{petal(58, 26, 20, 20)}</g>
      <circle cx="58" cy="26" r="5" fill="#e2bc5c" />
      <g fill="#7a1028" opacity=".9">{petal(140, 104, 18, 0)}</g>
      <circle cx="140" cy="104" r="4.5" fill="#e2bc5c" />
      <g fill="#c9a24f">
        <ellipse cx="80" cy="70" rx="12" ry="5" transform="rotate(-30 80 70)" />
        <ellipse cx="124" cy="84" rx="12" ry="5" transform="rotate(60 124 84)" />
        <circle cx="30" cy="12" r="3" /><circle cx="150" cy="140" r="3" /><circle cx="90" cy="18" r="2.5" />
      </g>
    </svg>
  );
}

export default function RoyalDecor({ art, contained = false }) {
  if (!art) return null;
  return (
    <div className={`rd ${contained ? 'rd-in' : ''}`} aria-hidden="true">
      {art.frame === 'rect' && <div className={`rd-frame ${art.redFrame ? 'red' : ''}`} />}
      {art.frame === 'inset' && <div className="rd-frame thin" />}
      {art.frame === 'arch' && <div className="rd-arch">{art.vines && <><i className="v l" /><i className="v r" /></>}</div>}
      {art.corners && (
        <>
          <Corner className="tl" /><Corner className="tr" /><Corner className="bl" /><Corner className="br" />
        </>
      )}
      {art.crown && <Crown />}
      {art.flowers && (
        <>
          <Flowers className="tr" /><Flowers className="bl" />
        </>
      )}
    </div>
  );
}
