import type { Metadata } from "next";
import { Suspense } from "react";
import { GroupStatsDashboard } from "@/components/GroupStatsDashboard";

export const metadata: Metadata = {
  title: "Group stats — Focusroom",
  description: "Weekly focus time and group streak.",
};

export default function GroupStatsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="app-page-main min-h-screen bg-slate-950 px-4 py-8 type-body text-slate-300">
          Loading group stats…
        </main>
      }
    >
      <ResolvedGroupStatsPage params={params} />
    </Suspense>
  );
}

async function ResolvedGroupStatsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroupStatsDashboard groupId={id} />;
}
