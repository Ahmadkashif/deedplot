import { expect, test } from "vitest";
import { askOwner } from "@/product/finished";
import { db } from "@/server/db";
import { join, pdf, type Person, signUp, upload } from "./helpers";
import { lot } from "./isolation-cases";

const lines = (p: Person, action: string) => db().prepare("select user_name from audit where workspace_id = ? and action = ?").all(p.ws, action) as { user_name: string }[];
async function refused(p: Person, method: string, url: string, body?: unknown) { const res = await p.call(method, url, body); expect(res.status).toBe(403); expect((await res.json()).error).toMatch(/Only an owner can [a-z ]+\. Ask person\d+\.$/); }
const scanOf = async (p: Person) => (await p.ok("POST", "/api/files", upload("deed.pdf", pdf))).file.id as string;
const attach = async (p: Person, job: any, file: string | null) => (await p.ok("PUT", `/api/jobs/${job.id}`, { version: job.version, doc: { ...job.doc, ours: { ...job.doc.ours, file } } })).job;

test("a member can delete a job that was never closed", async () => {
  const o = await signUp(), m = await join(o), { job } = await m.ok("POST", "/api/jobs", lot);
  await m.ok("DELETE", `/api/jobs/${job.id}`);
  expect(lines(o, "job.deleted")).toHaveLength(1);
});

test("only an owner can delete a closed job, also after it is opened again", async () => {
  const o = await signUp(), m = await join(o), scan = await scanOf(m), { job } = await m.ok("POST", "/api/jobs", { ...lot, file: scan }), url = `/api/jobs/${job.id}`;
  await m.ok("PATCH", url, { closed: true });
  await refused(m, "DELETE", url);
  await m.ok("PATCH", url, { closed: false });
  expect(lines(o, "job.reopened")[0].user_name).toBe(m.email.split("@")[0]);
  await refused(m, "DELETE", url);
  expect((await o.get(`/api/files/${scan}`)).status).toBe(200);
  await o.ok("DELETE", url);
  expect((await o.get(`/api/files/${scan}`)).status).toBe(404);
});

test("a member can't get a scan out of a job that was closed, by replacing it or with Undo", async () => {
  const o = await signUp(), m = await join(o), scan = await scanOf(m), { job } = await m.ok("POST", "/api/jobs", lot), url = `/api/jobs/${job.id}`;
  let now = await attach(m, job, scan);
  await m.ok("PATCH", url, { closed: true });
  await m.ok("PATCH", url, { closed: false });
  await refused(m, "POST", `${url}/undo`, { version: now.version });
  now = await attach(m, now, await scanOf(m));
  expect((await m.call("DELETE", `/api/files/${scan}`)).status).toBe(409);
  // Far more changes than the history of an open job keeps.
  db().prepare("update job set version = 900 where id = ?").run(job.id);
  await attach(m, { ...now, version: 900 }, null);
  expect((await m.call("DELETE", `/api/files/${scan}`)).status).toBe(409);
  expect((await o.get(`/api/files/${scan}`)).status).toBe(200);
});

test("the refusal names every owner", async () => {
  const o = await signUp(), two = await join(o, "owner"); await join(o);
  expect(askOwner({ id: o.ws })).toBe(`Only an owner can delete it. Ask ${o.email.split("@")[0]} or ${two.email.split("@")[0]}.`);
});
