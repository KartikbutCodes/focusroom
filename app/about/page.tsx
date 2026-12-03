import type { Metadata } from "next";
import { AboutPortfolio } from "@/components/AboutPortfolio";
import { creatorInfo } from "@/lib/creator";

export const metadata: Metadata = {
  title: `About ${creatorInfo.name} — FocusRoom`,
  description:
    "Meet the creator of FocusRoom and learn about the personal engineering project.",
};

export default function AboutPage() {
  return <AboutPortfolio />;
}
