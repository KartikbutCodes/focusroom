import Image from "next/image";

interface BrandLogoProps {
  className?: string;
}

export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <Image
      src="/focusroom-logo.png"
      alt=""
      aria-hidden="true"
      width={657}
      height={383}
      unoptimized
      className={className}
    />
  );
}
