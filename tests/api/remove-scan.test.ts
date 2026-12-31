import { expect, test } from "vitest";
import { db } from "@/server/db";
import { join, pdf, type Person, signUp, upload } from "./helpers";
import { lot } from "./isolation-cases";

const scanOf = async (p: Person, name = "wrong deed.pdf") => (await p.ok("POST", "/api/files", upload(name, pdf))).file.id as string;
const attach = async (p: Person, job: any, file: string | null) => (await p.ok("PUT", `/api/jobs/${job.id}`, { version: job.version, doc: { ...job.doc, ours: { ...job.doc.ours, file } } })).job;
const newJob = async (p: Person) => (await p.ok("POST", "/api/jobs", lot)).job;
const status = async (p: Person, method: string, url: string, body?: unknown) => (await p.call(method, url, body)).status;
const files = (p: Person) => db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws) as { n: number };

test("an owner removes a scan that was taken off, also from a job that was closed, and Undo leaves no dead link", async () => {
  const o = await signUp(), m = await join(o), scan = await scanOf(o), right = await scanOf(o, "right deed.pdf"), url = `/api/files/${scan}/for-good`;
  let job = await attach(o, await newJob(o), scan);
  await o.ok("PATCH", `/api/jobs/${job.id}`, { closed: true });
  await o.ok("PATCH", `/api/jobs/${job.id}`, { closed: false });
  // While the job shows it, nobody can.
  expect(await status(o, "DELETE", url)).toBe(409);
  job = await attach(o, job, right);
  const no = await m.call("DELETE", url);
  expect([no.status, (await no.json()).error]).toEqual([403, expect.stringMatching(/^Only an owner can remove a scan for good\. Ask person\d+\.$/)]);
  expect(await status(o, "GET", `/api/files/${scan}`)).toBe(200);

  await o.ok("DELETE", url);
  expect(await status(o, "GET", `/api/files/${scan}`)).toBe(404);
  expect(db().prepare("select 1 from job_before where instr(doc, ?) > 0").get(scan)).toBeUndefined();
  expect(files(o).n).toBe(1);
  expect(db().prepare("select subject, user_name from audit where workspace_id = ? and action = 'file.removed'").all(o.ws)).toEqual([{ subject: "wrong deed.pdf", user_name: o.email.split("@")[0] }]);
  job = (await o.ok("POST", `/api/jobs/${job.id}/undo`, { version: job.version })).job;
  expect(job.doc.ours).toMatchObject({ file: null, name: lot.tract });
  expect(await status(o, "GET", `/api/files/${right}`)).toBe(200);
});

test("a scan that another job shows can't be removed, and then its history stays whole", async () => {
  const o = await signUp(), scan = await scanOf(o), first = await attach(o, await newJob(o), scan), second = await attach(o, await newJob(o), scan);
  const off = await attach(o, first, null);
  expect(await status(o, "DELETE", `/api/files/${scan}/for-good`)).toBe(409);
  expect((await o.ok("POST", `/api/jobs/${first.id}/undo`, { version: off.version })).job.doc.ours.file).toBe(scan);
  expect((await o.ok("GET", `/api/jobs/${second.id}`)).job.doc.ours.file).toBe(scan);
});

test("someone with an old copy of the job open can't put a removed scan back", async () => {
  const o = await signUp(), scan = await scanOf(o), held = await attach(o, await newJob(o), scan), off = await attach(o, held, null);
  await o.ok("DELETE", `/api/files/${scan}/for-good`);
  expect(await status(o, "PUT", `/api/jobs/${off.id}`, { version: off.version, doc: held.doc })).toBe(400);
});
