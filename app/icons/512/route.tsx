import { ImageResponse } from "next/og";
import { PwaIconArt } from "@/components/PwaIconArt";
import { getBrandLogoDataUrl } from "@/lib/brand";

export const runtime = "edge";

export async function GET(request: Request) {
  const logoSrc = await getBrandLogoDataUrl(request);
  return new ImageResponse(<PwaIconArt size={512} logoSrc={logoSrc} />, {
    width: 512,
    height: 512,
    headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
  });
}
