import type { Metadata } from "next";
import { history } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { zoneOf } from "@/server/zone";

const words: Record<string, string> = { "workspace.zone": "changed the time zone to", "job.added": "added", "job.changed": "changed", "job.undone": "undid a change to", "job.wrote": "sent a message about", "job.printed": "downloaded from", "job.closed": "closed", "job.reopened": "opened again", "job.deleted": "deleted", "file.added": "added", "file.deleted": "deleted", "file.removed": "removed for good", "link.made": "made a private link:", "link.renewed": "renewed a private link:", "link.stopped": "switched off a private link:", "workspace.exported": "downloaded everything", "member.invited": "invited", "member.joined": "joined as", "member.role": "changed the role of", "member.left": "no longer includes", "invitation.cancelled": "cancelled the invitation to", "workspace.created": "set up", "workspace.renamed": "renamed the workspace to" };
export const metadata: Metadata = { title: "History" };

export default async function Page() {
  const ws = await pageWorkspace();
  const when = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: zoneOf(ws).zone });
  return (
    <>
      <h1>History</h1>
      <p style={{ margin: ".5rem 0 1rem" }}>The last 200 changes by anyone in your workspace. The full record is in the download on the settings page.</p>
      <ul className="changes" style={{ maxWidth: "46rem" }}>{history(ws.id, { count: 200 }).map((h) => (
        <li key={h.id}><p style={{ overflowWrap: "anywhere" }}>{h.user_name} {words[h.action] ?? h.action.replace(".", " ")}{h.subject && ` ${h.subject}`}</p><small className="soft"><time dateTime={h.at}>{when.format(new Date(h.at))}</time></small></li>
      ))}</ul>
    </>
  );
}
