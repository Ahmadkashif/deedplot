import { expect, test } from "vitest";
import { join, pdf, signUp, upload } from "./helpers";
import { lot } from "./isolation-cases";

test("a member can't delete a deed that a job holds, or one that Undo would bring back", async () => {
  const o = await signUp(), m = await join(o), { job } = await o.ok("POST", "/api/jobs", lot), url = `/api/jobs/${job.id}`;
  const scan = (await o.ok("POST", "/api/files", upload("deed.pdf", pdf))).file.id as string;
  const blocked = async () => { expect((await m.call("DELETE", `/api/files/${scan}`)).status).toBe(409); expect((await o.get(`/api/files/${scan}`)).status).toBe(200); };
  const held = (await o.ok("PUT", url, { version: 1, doc: { ...job.doc, ours: { ...job.doc.ours, file: scan } } })).job;
  await blocked();
  const off = (await o.ok("PUT", url, { version: held.version, doc: { ...held.doc, ours: { ...held.doc.ours, file: null } } })).job;
  await blocked();
  expect((await o.ok("POST", `${url}/undo`, { version: off.version })).job.doc.ours.file).toBe(scan);
  await o.ok("DELETE", url);
  expect((await o.get(`/api/files/${scan}`)).status).toBe(404);
});
