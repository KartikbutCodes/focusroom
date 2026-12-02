import type { Metadata } from "next";
import { GroupsDashboard } from "@/components/GroupsDashboard";

export const metadata: Metadata = {
  title: "Groups — Focusroom",
  description: "Create or join a private study group.",
};

export default function GroupsPage() {
  return <GroupsDashboard />;
}
