import type { Metadata } from "next";
import { GroupStatsDashboard } from "@/components/GroupStatsDashboard";

export const metadata: Metadata = {
  title: "Group stats — Focusroom",
  description: "Weekly focus time and group streak.",
};

export default async function GroupStatsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroupStatsDashboard groupId={id} />;
}
