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
        background: "linear-gradient(145deg, #050a08 0%, #0b1610 58%, #0b1d14 100%)",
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
          background: "radial-gradient(circle, rgba(77,242,161,.24), rgba(77,242,161,0) 70%)",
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
          border: `${Math.max(3, Math.round(size * 0.012))}px solid rgba(167,243,208,.48)`,
          background: "linear-gradient(160deg, rgba(77,242,161,.20), rgba(16,185,129,.10))",
          boxShadow: "0 18px 60px rgba(5,8,24,.55)",
          color: "#ecfdf5",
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
          background: "#4df2a1",
          boxShadow: "0 0 26px rgba(77,242,161,.82)",
        }}
      />
    </div>
  );
}
