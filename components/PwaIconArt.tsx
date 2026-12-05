interface PwaIconArtProps {
  size: number;
}

export function PwaIconArt({ size }: PwaIconArtProps) {
  const markSize = Math.round(size * 0.48);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        background: "linear-gradient(145deg, #080d1b 0%, #111a36 58%, #1b1c3c 100%)",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: "76%",
          height: "76%",
          left: "12%",
          top: "12%",
          borderRadius: "50%",
          background: "radial-gradient(circle, rgba(129,140,248,.28), rgba(129,140,248,0) 70%)",
        }}
      />
      <div
        style={{
          width: markSize,
          height: markSize,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: Math.round(size * 0.16),
          border: `${Math.max(3, Math.round(size * 0.012))}px solid rgba(199,210,254,.48)`,
          background: "linear-gradient(160deg, rgba(165,180,252,.22), rgba(99,102,241,.10))",
          boxShadow: "0 18px 60px rgba(5,8,24,.55)",
          color: "#eef2ff",
          fontSize: Math.round(size * 0.30),
          fontWeight: 700,
          letterSpacing: "-0.08em",
        }}
      >
        F
      </div>
      <div
        style={{
          position: "absolute",
          width: Math.round(size * 0.09),
          height: Math.round(size * 0.09),
          right: "28%",
          bottom: "28%",
          borderRadius: "50%",
          background: "#a5b4fc",
          boxShadow: "0 0 26px rgba(165,180,252,.85)",
        }}
      />
    </div>
  );
}
