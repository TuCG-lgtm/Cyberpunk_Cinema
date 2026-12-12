import React, { useMemo } from "react";

// Procedural cyberpunk skyline. Deterministic (seeded) so it never reshuffles.
const W = 1600;
const H = 900;
const NEON = ["#05d9e8", "#ff2a6d", "#d300c5", "#f9f002", "#7d5fff", "#39ff88"];
const SIGNS = ["CYBER", "HOTEL", "BAR", "ROSE", "2077", "NEON", "CINEMA", "ARCADE", "RAMEN", "シネマ", "映画", "酒場", "未来"];

function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function buildLayer({ seed, minW, maxW, minH, maxH, baseY, gap = 0, neonChance, signChance }) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const out = [];
  let x = -40;
  while (x < W + 40) {
    const w = minW + r() * (maxW - minW);
    const h = minH + r() * (maxH - minH);
    const top = baseY - h;
    const b = {
      x, w, h, top,
      color: pick(NEON),
      win: Math.floor(r() * 3),
      kind: pick(["flat", "flat", "step", "antenna", "slant", "spire"]),
      neonSide: r() < neonChance ? (r() < 0.5 ? "l" : "r") : null,
      bands: r() < neonChance ? Math.floor(1 + r() * 3) : 0,
      bandYs: [r(), r(), r()],
      sign: r() < signChance ? pick(SIGNS) : null,
      signColor: pick(NEON),
      signY: 0.15 + r() * 0.5,
      signSide: r() < 0.5 ? 0 : 1,
      stepW: 0.4 + r() * 0.3,
      stepH: 20 + r() * 50,
      flicker: r() < 0.3,
      delay: r() * 5,
    };
    out.push(b);
    x += w + gap * r();
  }
  return out;
}

function Building({ b, baseY, fillId, edge, dim }) {
  const { x, w, top } = b;
  const h = baseY - top + 200;
  if (edge) return <Neon b={b} baseY={baseY} />;
  const parts = [];
  // body shapes (silhouette extras)
  if (b.kind === "step") {
    const sw = w * b.stepW;
    parts.push(<rect key="s" x={x + (w - sw) / 2} y={top - b.stepH} width={sw} height={b.stepH + 2} fill={`url(#${fillId})`} />);
  } else if (b.kind === "spire") {
    parts.push(<polygon key="s" points={`${x + w * 0.3},${top + 1} ${x + w * 0.5},${top - 70} ${x + w * 0.7},${top + 1}`} fill={`url(#${fillId})`} />);
  } else if (b.kind === "antenna") {
    parts.push(<line key="s" x1={x + w / 2} x2={x + w / 2} y1={top} y2={top - 60} stroke="#222" strokeWidth="2" />);
    parts.push(<circle key="d" cx={x + w / 2} cy={top - 60} r="2.5" fill="#ff2a6d" />);
  }
  const bodyPts =
    b.kind === "slant"
      ? `${x},${top + 25} ${x + w},${top} ${x + w},${top + h} ${x},${top + h}`
      : null;

  return (
    <g>
      {parts}
      {bodyPts ? (
        <polygon points={bodyPts} fill={`url(#${fillId})`} />
      ) : (
        <rect x={x} y={top} width={w} height={h} fill={`url(#${fillId})`} />
      )}
      {/* lit windows */}
      {!dim && (
        <rect x={x + 4} y={top + 10} width={w - 8} height={Math.min(h, baseY - top) - 10} fill={`url(#win${b.win})`} opacity="0.5" />
      )}
      {dim && (
        <rect x={x + 3} y={top + 6} width={w - 6} height={Math.min(h, baseY - top) - 6} fill={`url(#winf)`} opacity="0.7" />
      )}
    </g>
  );
}

function Neon({ b, baseY }) {
  const { x, w, top } = b;
  const h = baseY - top + 200;
  return (
    <g>
      {b.neonSide && (
        <rect
          x={b.neonSide === "l" ? x : x + w - 3}
          y={top}
          width="3"
          height={Math.min(h, baseY - top)}
          fill={b.color}
        />
      )}
      {Array.from({ length: b.bands }).map((_, i) => (
          <rect key={i} x={x} y={top + 20 + b.bandYs[i] * (baseY - top - 40)} width={w} height="3" fill={b.color} opacity="0.9" />
        ))}
    </g>
  );
}

function Sign({ b, baseY }) {
  if (!b.sign) return null;
  const sx = b.signSide ? b.x + b.w + 2 : b.x - 2;
  const sy = b.top + 40 + b.signY * (baseY - b.top - 120);
  const vertical = !/[a-z]{6,}/i.test(b.sign) || b.sign.length <= 5;
  return (
    <g
      fill={b.signColor}
      stroke={b.signColor}
    >
      <rect x={sx - (b.signSide ? 0 : 20)} y={sy - 4} width="20" height={vertical ? b.sign.length * 20 + 14 : 30} rx="3" fill="#000" fillOpacity="0.55" strokeWidth="1.5" />
      <text
        x={sx + (b.signSide ? 10 : -10)}
        y={sy + 18}
        fontSize="17"
        fontWeight="800"
        textAnchor="middle"
        stroke="none"
        style={vertical ? { writingMode: "vertical-rl", textOrientation: "upright" } : undefined}
        transform={vertical ? `translate(0,-14)` : undefined}
      >
        {b.sign}
      </text>
    </g>
  );
}

function CyberCity() {
  const layers = useMemo(
    () => ({
      far: buildLayer({ seed: 11, minW: 70, maxW: 130, minH: 260, maxH: 620, baseY: 780, neonChance: 0.25, signChance: 0 }),
      mid: buildLayer({ seed: 29, minW: 110, maxW: 190, minH: 200, maxH: 760, baseY: 840, gap: 30, neonChance: 0.7, signChance: 0.35 }),
      near: buildLayer({ seed: 47, minW: 160, maxW: 280, minH: 120, maxH: 420, baseY: 910, gap: 260, neonChance: 0.6, signChance: 0.4 }),
    }),
    []
  );

  const cars = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 5 }).map(() => ({
      y: 12 + r() * 45,
      dur: 9 + r() * 9,
      delay: -r() * 14,
      color: NEON[Math.floor(r() * 4)],
      dir: r() < 0.5 ? 1 : -1,
      len: 24 + r() * 30,
    }));
  }, []);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <style>{`
        @keyframes cc-fly-r{from{transform:translate3d(-200px,0,0)}to{transform:translate3d(100vw,0,0)}}
        @keyframes cc-fly-l{from{transform:translate3d(100vw,0,0)}to{transform:translate3d(-200px,0,0)}}
        @media (prefers-reduced-motion:reduce){.cc-car{display:none}}
      `}</style>

      <svg className="cc-city absolute inset-0 h-full w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#05030f" />
            <stop offset="0.45" stopColor="#1a0a3d" />
            <stop offset="0.8" stopColor="#5a1470" />
            <stop offset="1" stopColor="#c0206f" />
          </linearGradient>
          <linearGradient id="bFar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2a1856" />
            <stop offset="1" stopColor="#6a2a7c" />
          </linearGradient>
          <linearGradient id="bMid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#120a2a" />
            <stop offset="1" stopColor="#2c1250" />
          </linearGradient>
          <linearGradient id="bNear" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#07040f" />
            <stop offset="1" stopColor="#14081f" />
          </linearGradient>
          <linearGradient id="fog" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff2a6d" stopOpacity="0" />
            <stop offset="1" stopColor="#ff2a6d" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="holo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#05d9e8" />
            <stop offset="1" stopColor="#d300c5" />
          </linearGradient>
          {/* window patterns */}
          {[["#05d9e8", 0], ["#ff2a6d", 1], ["#f9f002", 2]].map(([c, i]) => (
            <pattern key={i} id={`win${i}`} width="14" height="18" patternUnits="userSpaceOnUse" patternTransform={`translate(${i * 3} ${i * 5})`}>
              <rect x="2" y="3" width="4" height="6" fill={c} opacity="0.9" />
              <rect x={i === 1 ? 8 : 9} y="11" width="3" height="4" fill={c} opacity="0.55" />
              <rect x="9" y="2" width="3" height="4" fill={["#ff2a6d", "#f9f002", "#05d9e8"][i]} opacity="0.4" />
            </pattern>
          ))}
          <pattern id="winf" width="10" height="14" patternUnits="userSpaceOnUse">
            <rect x="2" y="3" width="2" height="3" fill="#b06cff" opacity="0.55" />
            <rect x="6" y="9" width="2" height="3" fill="#ff7ac8" opacity="0.4" />
          </pattern>
          <pattern id="pix" width="12" height="12" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#000" opacity="0.35" />
          </pattern>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.5" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="haze"><feGaussianBlur stdDeviation="2" /></filter>
        </defs>

        <rect width={W} height={H} fill="url(#sky)" />

        {/* moon / sun disc */}
        <circle cx="1180" cy="210" r="90" fill="#ff2a6d" opacity="0.18" filter="url(#haze)" />
        <circle cx="1180" cy="210" r="60" fill="#ff7ac8" opacity="0.35" />

        {/* far layer — hazy */}
        <g opacity="0.7">
          {layers.far.map((b, i) => (
            <Building key={i} b={b} baseY={780} fillId="bFar" dim />
          ))}
        </g>

        {/* mid layer */}
        <g>
          {layers.mid.map((b, i) => (
            <Building key={i} b={b} baseY={840} fillId="bMid" />
          ))}
        </g>
        <g filter="url(#glow)">
          {layers.mid.map((b, i) => (
            <Building key={i} b={{ ...b, kind: "flat" }} baseY={840} fillId="none" edge />
          ))}
        </g>

        {/* holographic billboard */}
        <g filter="url(#glow)">
          <rect x="700" y="170" width="230" height="330" fill="url(#holo)" opacity="0.55" />
          <rect x="700" y="170" width="230" height="330" fill="url(#pix)" />
          <rect x="700" y="170" width="230" height="330" fill="none" stroke="#05d9e8" strokeWidth="3" />
          <text x="815" y="300" textAnchor="middle" fontSize="27" fontWeight="900" letterSpacing="1" fill="#fff" stroke="none">CYBERPUNK</text>
          <text x="815" y="340" textAnchor="middle" fontSize="22" fontWeight="700" fill="#f9f002" stroke="none">CINEMA</text>
          <text x="815" y="400" textAnchor="middle" fontSize="16" fill="#fff" stroke="none">NOW SHOWING</text>
        </g>

        {/* neon signs on mid layer */}
        <g filter="url(#glow)">
          {layers.mid.map((b, i) => (
            <Sign key={i} b={b} baseY={840} />
          ))}
        </g>

        {/* near layer — dark foreground */}
        <g>
          {layers.near.map((b, i) => (
            <Building key={i} b={b} baseY={910} fillId="bNear" />
          ))}
        </g>
        <g filter="url(#glow)">
          {layers.near.map((b, i) => (
            <Building key={i} b={{ ...b, kind: "flat" }} baseY={910} fillId="none" edge dim />
          ))}
          {layers.near.map((b, i) => (
            <Sign key={`s${i}`} b={b} baseY={910} />
          ))}
        </g>

        {/* pink ground fog */}
        <rect y={H - 320} width={W} height="320" fill="url(#fog)" />
      </svg>

      {/* flying cars: transform-only animation, runs on the GPU */}
      {cars.map((c, i) => (
        <div
          key={i}
          className="cc-car absolute left-0"
          style={{
            top: `${c.y}%`,
            width: c.len * 2,
            height: 3,
            borderRadius: 2,
            background: `linear-gradient(${c.dir > 0 ? "90deg" : "270deg"}, transparent, ${c.color})`,
            boxShadow: `0 0 8px ${c.color}`,
            willChange: "transform",
            animation: `${c.dir > 0 ? "cc-fly-r" : "cc-fly-l"} ${c.dur}s linear infinite`,
            animationDelay: `${c.delay}s`,
          }}
        />
      ))}
      {/* static vignette */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_35%,rgba(0,0,0,0.6)_100%)]" />
    </div>
  );
}
export default React.memo(CyberCity);
