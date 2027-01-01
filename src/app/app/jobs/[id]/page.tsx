import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JobScreen } from "@/client/job";
import { askOwner, canDelete } from "@/product/finished";
import { getJob, messagesOf } from "@/product/jobs";
import { Oops } from "@/server/errors";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { dayOf, today, zoneOf } from "@/server/zone";

export const metadata: Metadata = { title: "Job" };
export default async function Page({ params, searchParams }: PageProps<"/app/jobs/[id]">) {
  const { id } = await params, { tab } = await searchParams, ws = await pageWorkspace();
  const job = (() => { try { return getJob(ws.data, id); } catch (e) { if (e instanceof Oops && e.status === 404) notFound(); throw e; } })();
  const start = (["conflicts", "deeds", "report", "changes"] as const).find((t) => t === tab) ?? "conflicts";
  return <JobScreen job={job} link={getShare(ws, "job", id)} messages={messagesOf(ws.id, id).map((m) => ({ ...m, on: dayOf(ws, m.created_at) }))} today={today(ws)} zone={zoneOf(ws).zone} start={start} me={ws.sample ? "" : ws.userName} ask={canDelete(ws, job) ? null : askOwner(ws)} />;
}
