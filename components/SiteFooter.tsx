import Link from "next/link";
import { creatorInfo } from "@/lib/creator";
import { BrandLogo } from "@/components/BrandLogo";
import { InstallAppButton } from "@/components/InstallAppButton";

export function SiteFooter() {
  return (
    <footer className="site-footer mt-auto border-t px-4 py-5 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 text-center text-xs sm:flex-row sm:text-left">
        <p>
          <Link
            href="/about"
            className="site-footer-link font-medium underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4"
          >
            About me
          </Link>
        </p>
        <p className="flex items-center gap-1.5">
          <BrandLogo className="h-auto w-7 shrink-0" />
          © {creatorInfo.copyrightYear} FocusRoom.
        </p>
        <InstallAppButton />
      </div>
    </footer>
  );
}
