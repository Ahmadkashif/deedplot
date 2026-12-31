import { z } from "zod";
import type { JobRow } from "@/product/jobs";
import { visitor } from "@/server/api";
import { Oops } from "@/server/errors";
import { scoped } from "@/server/scoped";

const Message = z.object({ text: z.string().trim().min(1, "Write your message first").max(2000, "Please keep it under 2,000 characters") });

/** Whoever has the link writes to the office from the report page. It changes nothing else. */
export const POST = visitor<JobRow>("job", async ({ visit, body }) => {
  const { text } = await body(Message);
  const data = scoped(visit.workspaceId);
  if (data.list("job_message", { where: { job_id: visit.row.id }, limit: 100 }).length >= 100) throw new Oops(429, "This page has reached its limit of messages. Please call the office that sent it.");
  data.insert("job_message", { job_id: visit.row.id, text });
  visit.record("Someone with the link", "job.wrote", visit.row.name);
});
