/** Where a scan is kept, and how an owner gets a wrong one out of the history. */
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile, fileInUse, getFile } from "../server/files.ts";
import type { Workspace } from "../server/workspace.ts";
import { deedsOf, readDoc } from "./doc.ts";
import { askOwner } from "./finished.ts";

const inJob = (workspaceId: string, file: string) => db().prepare("select name from job where workspace_id = ? and instr(doc, ?) > 0 limit 1").get(workspaceId, file) as { name: string } | undefined;

/** "job": a job shows it now. "history": it was taken off, and only Undo could bring it back. "loose": nothing holds it. */
export const scanIn = (workspaceId: string, file: string) => (inJob(workspaceId, file) ? "job" : fileInUse(workspaceId, file) ? "history" : "loose");

/** Deletes a scan that no job shows any more, and takes it out of every older version, so Undo can't bring back a dead link. */
export function removeForGood(ws: Workspace, id: string) {
  db().transaction(() => {
    const file = getFile(ws.id, id), job = inJob(ws.id, id);
    if (ws.role !== "owner") throw new Oops(403, askOwner(ws, "remove a scan for good"), "owner_only");
    if (job) throw new Oops(409, `${job.name} still shows this scan. Remove that deed or read it from another scan first.`);
    const older = db().prepare("select id, doc from job_before where workspace_id = ? and instr(doc, ?) > 0").all(ws.id, id) as { id: string; doc: string }[];
    for (const o of older) {
      const doc = readDoc(JSON.parse(o.doc));
      for (const deed of deedsOf(doc)) if (deed.file === id) deed.file = null;
      ws.data.update("job_before", o.id, { doc: JSON.stringify(doc) });
    }
    if (fileInUse(ws.id, id)) throw new Oops(409, "Something else still holds this scan, so it can't be removed.");
    deleteFile(ws.id, id);
    ws.record("file.removed", file.name);
  }).immediate();
}
