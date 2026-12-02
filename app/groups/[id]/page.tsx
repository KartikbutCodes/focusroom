import type { Metadata } from "next";
import { GroupsDashboard } from "@/components/GroupsDashboard";

export const metadata: Metadata = {
  title: "Study group — Focusroom",
};

export default async function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroupsDashboard groupId={id} />;
}
