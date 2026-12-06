interface ThemeMeshProps {
  className: string;
  animated?: boolean;
}

export function ThemeMesh({ className, animated = false }: ThemeMeshProps) {
  const horizontalLines = Array.from({ length: 19 }, (_, index) => {
    const y = 250 + index * 27;
    const wave = 38 + Math.cos(index * 0.48) * 18;
    return `M-80 ${y} C220 ${y - wave} 460 ${y + wave} 720 ${y + Math.sin(index * 0.4) * wave} S1120 ${y - wave * 0.8} 1520 ${y + wave * 0.35}`;
  });
  const verticalLines = Array.from({ length: 25 }, (_, index) => {
    const x = -80 + index * 64;
    const sway = Math.sin(index * 0.52) * 42;
    return `M${x} 180 C${x + sway} 310 ${x - sway} 500 ${x + sway * 0.45} 780`;
  });

  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 1440 780"
      preserveAspectRatio="none"
    >
      <g
        className={animated ? "focus-atmosphere-mesh-drift" : undefined}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.15"
      >
        <g className={animated ? "focus-atmosphere-mesh-pulse" : undefined}>
          {horizontalLines.map((path, index) => (
            <path key={`horizontal-${index}`} d={path} opacity="0.48" />
          ))}
          {verticalLines.map((path, index) => (
            <path key={`vertical-${index}`} d={path} opacity="0.30" />
          ))}
        </g>
      </g>
    </svg>
  );
}
