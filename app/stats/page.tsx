import type { Metadata } from "next";
import { StatsDashboard } from "@/components/StatsDashboard";

export const metadata: Metadata = {
  title: "Stats — Focusroom",
  description: "Personal study totals, subject hours, weekly activity, and streak.",
};

export default function StatsPage() {
  return <StatsDashboard />;
}
