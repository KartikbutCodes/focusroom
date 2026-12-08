import type { Metadata } from "next";
import { Suspense } from "react";
import { GroupsDashboard } from "@/components/GroupsDashboard";

export const metadata: Metadata = {
  title: "Study group — Focusroom",
};

export default function GroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="app-page-main min-h-screen bg-slate-950 px-4 py-8 type-body text-slate-300">
          Loading study group…
        </main>
      }
    >
      <ResolvedGroupPage params={params} />
    </Suspense>
  );
}

async function ResolvedGroupPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <GroupsDashboard groupId={id} />;
}
