import { z } from "zod";
import { Doc, deedsOf } from "@/product/doc";
import { assertCanDelete } from "@/product/finished";
import { getJob, type JobRow, saveJob } from "@/product/jobs";
import { api } from "@/server/api";
import { Oops } from "@/server/errors";
import { deleteFile, fileInUse } from "@/server/files";
import { assertRoom } from "@/server/plans";

export const GET = api(({ ws, params }) => ({ job: getJob(ws.data, params.id) }));

export const PUT = api(async ({ ws, params, body }) => {
  const { version, doc: given } = await body(z.object({ version: z.number().int(), doc: Doc })), doc = given as Doc;
  const had = deedsOf(getJob(ws.data, params.id).doc).map((d) => d.file);
  // An attached scan must be one of this workspace's own.
  for (const d of deedsOf(doc)) if (d.file && !had.includes(d.file) && !ws.data.find("file", d.file)) throw new Oops(400, "That scan was not found. Upload it again.");
  return { job: saveJob(ws, params.id, version, doc) };
});

export const PATCH = api(async ({ ws, params, body }) => {
  const { closed } = await body(z.object({ closed: z.boolean() }));
  const j = getJob(ws.data, params.id);
  if (!closed && j.closed) assertRoom(ws.id, "open jobs");
  ws.data.update<JobRow>("job", j.id, { closed });
  ws.record(closed ? "job.closed" : "job.reopened", j.name);
});

export const DELETE = api(({ ws, params }) => {
  const j = getJob(ws.data, params.id);
  assertCanDelete(ws, j, `${j.name} was closed.`);
  ws.data.remove("job", j.id);
  // A scan goes with its last job. Another job may still show it, or bring it back with Undo.
  for (const d of deedsOf(j.doc)) if (d.file && ws.data.find("file", d.file) && !fileInUse(ws.id, d.file)) deleteFile(ws.id, d.file);
  ws.record("job.deleted", j.name);
});
