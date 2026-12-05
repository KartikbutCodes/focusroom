/* eslint-disable @next/next/no-img-element -- ImageResponse needs a plain img for its embedded logo. */
interface PwaIconArtProps {
  size: number;
  logoSrc: string;
}

export function PwaIconArt({ size, logoSrc }: PwaIconArtProps) {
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
      <img
        src={logoSrc}
        alt=""
        width={Math.round(size * 0.78)}
        height={Math.round(size * 0.46)}
        style={{ objectFit: "contain" }}
      />
    </div>
  );
}
