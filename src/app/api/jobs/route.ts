import { type Doc, NewJob, readDoc, toDeed } from "@/product/doc";
import { addJob, listJobs } from "@/product/jobs";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws }) => ({ jobs: listJobs(ws.data) }));

export const POST = api(async ({ ws, body }) => {
  const { name, place, tract, source, text, file } = await body(NewJob);
  if (file && !ws.data.find("file", file)) throw new Oops(400, "That scan was not found. Upload it again.");
  const doc: Doc = readDoc({ name, place, ours: toDeed("ours", tract, text, { source, file }) });
  assertRoom(ws.id, "open jobs");
  const job = addJob(ws.data, doc);
  ws.record("job.added", job.name);
  return { job };
});
