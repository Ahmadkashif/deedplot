import { expect, test } from "vitest";
import { type Browser, join, pdf, signUp, upload } from "./helpers";
import { lot } from "./isolation-cases";

const status = async (p: Browser, scan: string) => (await p.get(`/api/files/${scan}`)).status;
const attach = async (p: Browser, job: any, file: string | null) =>
  (await p.ok("PUT", `/api/jobs/${job.id}`, { version: job.version, doc: { ...job.doc, ours: { ...job.doc.ours, file } } })).job;

test("a scan that two jobs share stays until the last of them is deleted", async () => {
  const o = await signUp(), m = await join(o), scan = (await o.ok("POST", "/api/files", upload("deed.pdf", pdf))).file.id as string;
  const first = (await o.ok("POST", "/api/jobs", { ...lot, file: scan })).job, second = (await m.ok("POST", "/api/jobs", { ...lot, file: scan })).job;
  await m.ok("DELETE", `/api/jobs/${second.id}`);
  expect(await status(o, scan)).toBe(200);
  await o.ok("DELETE", `/api/jobs/${first.id}`);
  expect(await status(o, scan)).toBe(404);
});

test("a scan stays while another job could bring it back with Undo", async () => {
  const o = await signUp(), scan = (await o.ok("POST", "/api/files", upload("deed.pdf", pdf))).file.id as string;
  const first = (await o.ok("POST", "/api/jobs", { ...lot, file: scan })).job, second = (await o.ok("POST", "/api/jobs", { ...lot, file: scan })).job;
  const off = await attach(o, first, null);
  await o.ok("DELETE", `/api/jobs/${second.id}`);
  expect(await status(o, scan)).toBe(200);
  expect((await o.ok("POST", `/api/jobs/${first.id}/undo`, { version: off.version })).job.doc.ours.file).toBe(scan);
});
