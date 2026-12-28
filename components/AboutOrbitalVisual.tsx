import { BrandLogo } from "@/components/BrandLogo";

const HERO_STARS = [
  { x: 4, y: 16, r: 1.5, delay: "0s", dur: "2.9s" },
  { x: 12, y: 6, r: 1.1, delay: "1.1s", dur: "3.8s" },
  { x: 24, y: 12, r: 1.8, delay: "0.4s", dur: "2.6s" },
  { x: 38, y: 4, r: 1.2, delay: "1.5s", dur: "4.1s" },
  { x: 56, y: 3, r: 1.0, delay: "2.1s", dur: "3.5s" },
  { x: 74, y: 7, r: 1.5, delay: "0.8s", dur: "3.2s" },
  { x: 88, y: 18, r: 1.9, delay: "0.2s", dur: "2.8s" },
  { x: 96, y: 34, r: 1.3, delay: "1.7s", dur: "3.9s" },
  { x: 95, y: 54, r: 1.1, delay: "0.6s", dur: "4.4s" },
  { x: 90, y: 72, r: 1.7, delay: "1.2s", dur: "3.0s" },
  { x: 82, y: 86, r: 1.4, delay: "2.3s", dur: "3.7s" },
  { x: 64, y: 95, r: 1.6, delay: "0.5s", dur: "3.1s" },
  { x: 44, y: 96, r: 1.2, delay: "1.9s", dur: "4.2s" },
  { x: 22, y: 89, r: 1.7, delay: "0.7s", dur: "3.4s" },
  { x: 10, y: 74, r: 1.2, delay: "1.4s", dur: "4.0s" },
  { x: 4, y: 52, r: 1.6, delay: "0.3s", dur: "3.3s" },
  { x: 6, y: 34, r: 1.0, delay: "2.4s", dur: "4.6s" },
  { x: 19, y: 30, r: 1.1, delay: "1.0s", dur: "3.6s" },
  { x: 78, y: 36, r: 1.2, delay: "1.8s", dur: "3.1s" },
  { x: 80, y: 66, r: 1.0, delay: "0.9s", dur: "4.3s" },
  { x: 28, y: 74, r: 1.3, delay: "1.6s", dur: "3.5s" },
  { x: 62, y: 15, r: 1.1, delay: "2.6s", dur: "3.8s" },
  { x: 34, y: 19, r: 1.0, delay: "0.1s", dur: "4.5s" },
  { x: 68, y: 82, r: 1.2, delay: "2.0s", dur: "3.2s" },
] as const;

/**
 * Bold, animated deep-space orbital system for the /about hero section.
 * Pure CSS + SVG (no extra libraries) with full prefers-reduced-motion support.
 */
export function AboutOrbitalVisual() {
  return (
    <div
      aria-hidden="true"
      className="orbital-stage relative mx-auto grid aspect-square w-full max-w-[460px] place-items-center select-none"
    >
      {/* Rich pulsing nebula backdrop */}
      <div className="orbital-nebula absolute inset-[4%] rounded-full blur-3xl" />

      {/* Periodic diagonal shooting star */}
      <span className="orbital-shooting-star pointer-events-none absolute left-[12%] top-[14%]" />

      {/* Deep-space starfield, intersecting 3D orbital planes & radar arcs */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <defs>
          <radialGradient id="orbital-star-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ecfdf5" stopOpacity="1" />
            <stop offset="100%" stopColor="#34d399" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Crosshair telemetry axes */}
        <g stroke="rgba(110, 231, 183, 0.16)" strokeWidth="0.24">
          <line x1="50" y1="0" x2="50" y2="14" />
          <line x1="50" y1="86" x2="50" y2="100" />
          <line x1="0" y1="50" x2="14" y2="50" />
          <line x1="86" y1="50" x2="100" y2="50" />
        </g>

        {/* Twinkling stars */}
        {HERO_STARS.map((star, index) => (
          <circle
            key={index}
            cx={star.x}
            cy={star.y}
            r={star.r * 0.72}
            fill={index % 3 === 0 ? "#6ee7b7" : index % 4 === 0 ? "#5eead4" : "#f0fdf4"}
            className="orbital-star"
            style={{
              animationDelay: star.delay,
              animationDuration: star.dur,
            }}
          />
        ))}

        {/* 4-point hero starbursts */}
        <path
          d="M84 10 L84.8 13.4 L88.2 14.2 L84.8 15 L84 18.4 L83.2 15 L79.8 14.2 L83.2 13.4 Z"
          fill="#6ee7b7"
          className="orbital-star"
          style={{ animationDelay: "0.3s", animationDuration: "2.8s" }}
        />
        <path
          d="M13 80 L13.7 82.8 L16.5 83.5 L13.7 84.2 L13 87 L12.3 84.2 L9.5 83.5 L12.3 82.8 Z"
          fill="#5eead4"
          className="orbital-star"
          style={{ animationDelay: "1.1s", animationDuration: "3.4s" }}
        />
        <path
          d="M22 22 L22.5 24 L24.5 24.5 L22.5 25 L22 27 L21.5 25 L19.5 24.5 L21.5 24 Z"
          fill="#d1fae5"
          className="orbital-star"
          style={{ animationDelay: "1.8s", animationDuration: "3.0s" }}
        />

        {/* Intersecting 3D planetary ellipse plane #1 (-24 deg) with bright comet */}
        <g transform="rotate(-24 50 50)">
          <ellipse
            cx="50"
            cy="50"
            rx="48"
            ry="19"
            fill="none"
            stroke="rgba(110, 231, 183, 0.28)"
            strokeWidth="0.38"
            strokeDasharray="3 2.2"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="48"
            ry="19"
            fill="none"
            stroke="rgba(77, 242, 161, 0.9)"
            strokeWidth="0.85"
            strokeDasharray="24 192"
            strokeLinecap="round"
            className="orbital-ellipse-comet"
          />
        </g>

        {/* Intersecting 3D planetary ellipse plane #2 (+20 deg) with cyan comet */}
        <g transform="rotate(20 50 50)">
          <ellipse
            cx="50"
            cy="50"
            rx="45"
            ry="16"
            fill="none"
            stroke="rgba(94, 234, 212, 0.24)"
            strokeWidth="0.34"
            strokeDasharray="1.8 2.6"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="45"
            ry="16"
            fill="none"
            stroke="rgba(94, 234, 212, 0.85)"
            strokeWidth="0.7"
            strokeDasharray="18 182"
            strokeLinecap="round"
            className="orbital-ellipse-comet-alt"
          />
        </g>

        {/* Outer precision radar ring */}
        <circle
          cx="50"
          cy="50"
          r="43"
          fill="none"
          stroke="rgba(110, 231, 183, 0.3)"
          strokeWidth="0.38"
          strokeDasharray="1.2 3.2"
          className="orbital-svg-spin-slow"
        />

        {/* Inner telemetry arc ring */}
        <circle
          cx="50"
          cy="50"
          r="33.5"
          fill="none"
          stroke="rgba(77, 242, 161, 0.42)"
          strokeWidth="0.48"
          strokeDasharray="28 14 8 14"
          strokeLinecap="round"
          className="orbital-svg-spin-reverse"
        />
      </svg>

      {/* Outer orbit track with hero ringed emerald gas giant */}
      <div className="orbital-track-outer absolute inset-[5%] rounded-full border border-emerald-300/25">
        <div className="orbital-planet-emerald absolute -top-3.5 left-1/2 -translate-x-1/2">
          <span className="orbital-planet-ring block" />
        </div>
      </div>

      {/* Middle orbit track with teal ice planet + its own mini moon */}
      <div className="orbital-track-mid absolute inset-[16%] rounded-full border border-teal-300/22">
        <div className="orbital-planet-teal-wrap absolute -bottom-2 left-1/2 -translate-x-1/2">
          <span className="orbital-moon-teal block h-4 w-4 rounded-full" />
          <span className="orbital-mini-moon-orbit absolute -inset-2 rounded-full">
            <span className="absolute -top-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-emerald-100 shadow-[0_0_8px_rgba(209,250,229,0.95)]" />
          </span>
        </div>
      </div>

      {/* Fast inner beacon satellite */}
      <div className="orbital-track-inner absolute inset-[23%] rounded-full border border-emerald-300/18">
        <span className="orbital-satellite absolute -right-1.5 top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full" />
      </div>

      {/* Central glowing reactor core */}
      <div className="orbital-core-halo relative grid h-[48%] w-[48%] place-items-center rounded-full p-[1.5px] shadow-[0_0_60px_-10px_rgba(77,242,161,0.45)]">
        <div className="portfolio-visual-center relative grid h-full w-full place-items-center rounded-full border text-center shadow-2xl">
          <div>
            <BrandLogo className="mx-auto h-auto w-20" />
            <p className="mt-4 type-caption type-eyebrow">FocusRoom</p>
            <p className="portfolio-muted mt-1 type-caption">find your focus</p>
          </div>
        </div>
      </div>

      {/* Live HUD telemetry labels */}
      <span className="portfolio-orbit-label orbital-hud-a absolute right-0 top-[18%] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 type-caption">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(77,242,161,1)]" />
        focus
      </span>
      <span className="portfolio-orbit-label orbital-hud-b absolute bottom-[14%] left-[2%] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 type-caption">
        <span className="h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_10px_rgba(94,234,212,1)]" />
        reset
      </span>
    </div>
  );
}
