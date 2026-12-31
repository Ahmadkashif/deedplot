import { getJob } from "@/product/jobs";
import { api } from "@/server/api";
import { db } from "@/server/db";

/** Marks the job's messages as read. */
export const POST = api(({ ws, params }) => {
  const f = getJob(ws.data, params.id);
  db().prepare("update job_message set read_at = ? where workspace_id = ? and job_id = ? and read_at is null").run(new Date().toISOString(), ws.id, f.id);
});
