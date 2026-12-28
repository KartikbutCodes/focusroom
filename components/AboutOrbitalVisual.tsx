import { BrandLogo } from "@/components/BrandLogo";

const HERO_STARS = [
  { x: 6, y: 18, r: 1.2, delay: "0s", dur: "3.8s" },
  { x: 14, y: 8, r: 0.9, delay: "1.1s", dur: "4.6s" },
  { x: 26, y: 14, r: 1.4, delay: "0.5s", dur: "3.2s" },
  { x: 76, y: 9, r: 1.1, delay: "1.7s", dur: "4.1s" },
  { x: 88, y: 20, r: 1.5, delay: "0.3s", dur: "3.6s" },
  { x: 94, y: 42, r: 1.0, delay: "2.0s", dur: "4.9s" },
  { x: 91, y: 71, r: 1.3, delay: "0.8s", dur: "3.4s" },
  { x: 78, y: 88, r: 1.0, delay: "1.4s", dur: "4.3s" },
  { x: 62, y: 94, r: 1.4, delay: "2.3s", dur: "3.9s" },
  { x: 22, y: 86, r: 1.2, delay: "0.6s", dur: "4.5s" },
  { x: 8, y: 66, r: 1.0, delay: "1.9s", dur: "3.7s" },
  { x: 5, y: 44, r: 1.3, delay: "0.2s", dur: "4.8s" },
  { x: 35, y: 4, r: 0.9, delay: "1.5s", dur: "5.1s" },
  { x: 66, y: 16, r: 0.8, delay: "2.5s", dur: "4.0s" },
  { x: 18, y: 52, r: 0.8, delay: "0.9s", dur: "3.5s" },
  { x: 84, y: 55, r: 0.9, delay: "1.2s", dur: "4.2s" },
] as const;

/**
 * Animated orbital space visual for the /about hero section.
 * Uses pure CSS/SVG transforms (no extra libraries) with reduced-motion support.
 */
export function AboutOrbitalVisual() {
  return (
    <div
      aria-hidden="true"
      className="orbital-stage relative mx-auto grid aspect-square w-full max-w-[420px] place-items-center select-none"
    >
      {/* Ambient nebula bloom */}
      <div className="orbital-nebula absolute inset-[10%] rounded-full blur-3xl" />

      {/* Subtle twinkling starfield + faint telemetry crosshairs */}
      <svg
        viewBox="0 0 100 100"
        className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
      >
        <g stroke="rgba(110, 231, 183, 0.08)" strokeWidth="0.2">
          <line x1="50" y1="2" x2="50" y2="14" />
          <line x1="50" y1="86" x2="50" y2="98" />
          <line x1="2" y1="50" x2="14" y2="50" />
          <line x1="86" y1="50" x2="98" y2="50" />
        </g>

        {HERO_STARS.map((star, index) => (
          <circle
            key={index}
            cx={star.x}
            cy={star.y}
            r={star.r * 0.65}
            fill={index % 3 === 0 ? "#a7f3d0" : "#ecfdf5"}
            className="orbital-star"
            style={{
              animationDelay: star.delay,
              animationDuration: star.dur,
            }}
          />
        ))}

        {/* Crisp 4-point accent stars */}
        <path
          d="M84 12 L84.6 14.4 L87 15 L84.6 15.6 L84 18 L83.4 15.6 L81 15 L83.4 14.4 Z"
          fill="#6ee7b7"
          className="orbital-star"
          style={{ animationDelay: "0.4s", animationDuration: "3.1s" }}
        />
        <path
          d="M14 78 L14.5 79.9 L16.4 80.4 L14.5 80.9 L14 82.8 L13.5 80.9 L11.6 80.4 L13.5 79.9 Z"
          fill="#5eead4"
          className="orbital-star"
          style={{ animationDelay: "1.3s", animationDuration: "4.4s" }}
        />

        {/* Tilted 3D planetary ellipse track */}
        <g transform="rotate(-24 50 50)">
          <ellipse
            cx="50"
            cy="50"
            rx="46"
            ry="18"
            fill="none"
            stroke="rgba(94, 234, 212, 0.16)"
            strokeWidth="0.32"
            strokeDasharray="2.5 2"
            className="orbital-ellipse-track"
          />
          <ellipse
            cx="50"
            cy="50"
            rx="46"
            ry="18"
            fill="none"
            stroke="rgba(77, 242, 161, 0.55)"
            strokeWidth="0.55"
            strokeDasharray="18 190"
            strokeLinecap="round"
            className="orbital-ellipse-comet"
          />
        </g>

        {/* Outer dashed radar ring */}
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="rgba(110, 231, 183, 0.16)"
          strokeWidth="0.3"
          strokeDasharray="1.5 3.5"
          className="orbital-svg-spin-slow"
        />

        {/* Inner telemetry arc ring */}
        <circle
          cx="50"
          cy="50"
          r="33"
          fill="none"
          stroke="rgba(77, 242, 161, 0.24)"
          strokeWidth="0.35"
          strokeDasharray="24 18 6 18"
          strokeLinecap="round"
          className="orbital-svg-spin-reverse"
        />
      </svg>

      {/* Outer planet orbit track (rotates smoothly with an emerald planet + ring) */}
      <div className="orbital-track-outer absolute inset-[6%] rounded-full border border-emerald-200/12">
        <div className="orbital-planet-emerald absolute -top-2.5 left-1/2 -translate-x-1/2">
          <span className="orbital-planet-ring block" />
        </div>
      </div>

      {/* Middle moon orbit track (counter-rotating teal ice moon) */}
      <div className="orbital-track-mid absolute inset-[17%] rounded-full border border-teal-200/12">
        <span className="orbital-moon-teal absolute -bottom-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rounded-full" />
      </div>

      {/* Fast inner satellite / beacon orbit */}
      <div className="orbital-track-inner absolute inset-[23%] rounded-full border border-emerald-300/10">
        <span className="orbital-satellite absolute -right-1 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full" />
      </div>

      {/* Central glowing reactor core */}
      <div className="orbital-core-halo relative grid h-[50%] w-[50%] place-items-center rounded-full p-[1px]">
        <div className="portfolio-visual-center relative grid h-full w-full place-items-center rounded-full border text-center shadow-2xl">
          <div>
            <BrandLogo className="mx-auto h-auto w-20" />
            <p className="mt-4 type-caption type-eyebrow">FocusRoom</p>
            <p className="portfolio-muted mt-1 type-caption">find your focus</p>
          </div>
        </div>
      </div>

      {/* HUD telemetry labels */}
      <span className="portfolio-orbit-label orbital-hud-a absolute right-0 top-[20%] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 type-caption">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(77,242,161,0.9)]" />
        focus
      </span>
      <span className="portfolio-orbit-label orbital-hud-b absolute bottom-[15%] left-[4%] inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 type-caption">
        <span className="h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_8px_rgba(94,234,212,0.9)]" />
        reset
      </span>
    </div>
  );
}
