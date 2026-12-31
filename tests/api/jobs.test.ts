import { expect, test } from "vitest";
import { units } from "@/engine";
import { checkWords, findings } from "@/product/words";
import { prints } from "@/product/print";
import { product } from "@config";
import { join, pdf, signUp, upload } from "./helpers";
import { lot } from "./isolation-cases";

const start = async () => { const p = await signUp(), { job } = await p.ok("POST", "/api/jobs", lot); return { p, job, url: `/api/jobs/${job.id}` }; };

test("a pasted deed becomes a tract with its calls", async () => {
  const { job } = await start();
  expect(job.doc.ours).toMatchObject({ name: "Tract SECRET-A", closes: true }); expect(job.doc.ours.calls).toHaveLength(4);
});
test("a change is saved, named in the history, and undone one step at a time", async () => {
  const { p, job, url } = await start();
  const two = (await p.ok("PUT", url, { version: 1, doc: { ...job.doc, place: "First" } })).job;
  const three = (await p.ok("PUT", url, { version: two.version, doc: { ...two.doc, place: "Second" } })).job;
  const { changes } = await p.ok("GET", `${url}/changes`);
  expect(changes[0]).toMatchObject({ user_name: p.email.split("@")[0], what: 'Place changed from "First" to "Second"' });
  const back = (await p.ok("POST", `${url}/undo`, { version: three.version })).job;
  expect(back.doc.place).toBe("First");
  const first = (await p.ok("POST", `${url}/undo`, { version: back.version })).job;
  expect(first.doc).toEqual(job.doc);
  expect((await p.post(`${url}/undo`, { version: first.version })).status).toBe(400);
});
test("two people changing one job can't overwrite each other", async () => {
  const { p, job, url } = await start(), other = await join(p);
  await other.ok("PUT", url, { version: 1, doc: { ...job.doc, place: "Theirs" } });
  const res = await p.call("PUT", url, { version: 1, doc: { ...job.doc, place: "Mine" } });
  expect([res.status, (await res.json()).code]).toEqual([409, "stale"]);
});
test("every choice on every list is accepted and saved, and made-up ones are refused", async () => {
  const { p, job, url } = await start(); let v = 1; const save = async (doc: object) => { const j = (await p.ok("PUT", url, { version: v, doc })).job; v = j.version; return j.doc; };
  const calls = job.doc.ours.calls, first = (c: object) => ({ ...job.doc, ours: { ...job.doc.ours, calls: [{ ...calls[0], ...c }, ...calls.slice(1)] } });
  for (const unit of Object.keys(units)) expect((await save(first({ distance: [{ n: "10", unit }] }))).ours.calls[0].distance).toEqual([{ n: "10", unit }]);
  for (const due of ["N", "S", "E", "W"]) expect((await save(first({ bearing: { due } }))).ours.calls[0].bearing).toEqual({ due });
  for (const ns of ["N", "S"]) for (const ew of ["E", "W"]) expect((await save(first({ bearing: { ns, ew, d: "10", m: "", s: "" } }))).ours.calls[0].bearing).toMatchObject({ ns, ew });
  for (const side of ["left", "right", ""]) expect((await save(first({ kind: "curve", curve: { side, radius: [{ n: "300", unit: "ft" }], arc: [], delta: null, chord: [], tangent: false } }))).ours.calls[0].curve.side).toBe(side);
  const near = (x: object) => ({ ...job.doc, neighbors: [{ ...job.doc.ours, id: "n1", name: "Next", ...x }] });
  for (const [what] of findings) expect((await save(near({ finding: { what, reason: "Looked", by: "Lee" } }))).neighbors[0].finding.what).toBe(what);
  for (const [result] of checkWords) expect((await save(near({ checks: { k: { result, by: "Lee" } } }))).neighbors[0].checks.k.result).toBe(result);
  for (const bad of [first({ distance: [{ n: "10", unit: "smoot" }] }), first({ distance: [{ n: "1e9", unit: "ft" }] }), first({ bearing: { due: "Q" } }), near({ tolerance: 0 }), near({ finding: { what: "x", reason: "a", by: "b" } }), near({ finding: { what: "ours", reason: " ", by: "b" } }), near({ join: { a: "../x", b: "start", turn: 0, by: "Lee" } }), { ...job.doc, name: " " }]) expect((await p.call("PUT", url, { version: v, doc: bad })).status, JSON.stringify(bad).slice(0, 200)).toBe(400);
});
test("only this workspace's scans can be attached, and they go with the job", async () => {
  const { p, job, url } = await start(), other = await signUp();
  const mine = (await p.ok("POST", "/api/files", upload("deed.pdf", pdf))).file.id, theirs = (await other.ok("POST", "/api/files", upload("x.pdf", pdf))).file.id;
  const doc = (file: string) => ({ version: 1, doc: { ...job.doc, ours: { ...job.doc.ours, file } } });
  expect([(await p.call("PUT", url, doc(theirs))).status, (await p.post("/api/jobs", { ...lot, file: theirs })).status]).toEqual([400, 400]);
  expect((await p.ok("PUT", url, doc(mine))).job.doc.ours.file).toBe(mine);
  await p.ok("DELETE", url);
  expect([(await p.get(url)).status, (await p.get(`/api/files/${mine}`)).status, (await other.get(`/api/files/${theirs}`)).status]).toEqual([404, 404, 200]);
});
test("a closed job keeps everything, makes room, and can't be reopened past the limit", async () => {
  const { p, job, url } = await start();
  await p.ok("PATCH", url, { closed: true });
  expect((await p.ok("GET", url)).job).toMatchObject({ closed: true, doc: job.doc });
  for (let i = 0; i < 10; i++) await p.ok("POST", "/api/jobs", lot);
  expect((await p.call("PATCH", url, { closed: false })).status).toBe(402);
});
test("every paper downloads", async () => {
  const { p, url } = await start(), types = { report: "application/pdf", plot: "application/pdf", dxf: "application/dxf", csv: "text/csv; charset=utf-8" };
  for (const what of prints) { const res = await p.post(`${url}/print`, { what, deed: "ours" }), body = Buffer.from(await res.arrayBuffer()); expect([res.status, res.headers.get("content-type")]).toEqual([200, types[what]]); if (types[what].endsWith("pdf")) expect(body.subarray(0, 5).toString()).toBe("%PDF-"); }
  expect((await p.post(`${url}/print`, { what: "../x" })).status).toBe(400);
});
test("every kind of scan we say we take is taken, kept and given back, and other kinds are refused", async () => {
  const { p, job, url } = await start(), raw = (s: string) => Buffer.from(s, "base64");
  const kinds: Record<string, [string, string | Buffer<ArrayBuffer>]> = {
    "application/pdf": ["scan.pdf", pdf], "text/plain": ["note.txt", "Beginning at a stone"],
    "image/png": ["scan.png", raw("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGN89+4dAwMDEwMDAwMDAwAhogLOinJPCQAAAABJRU5ErkJggg==")],
    "image/webp": ["scan.webp", raw("UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoCAAIAAUAmJaQAA3AA/vv2AAA=")],
    "image/jpeg": ["scan.jpg", raw("/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD26iiigD//2Q==")],
  };
  expect(Object.keys(kinds).sort()).toEqual([...product.uploads.types].sort());
  let version = 1;
  for (const [type, [name, data]] of Object.entries(kinds)) {
    const file = (await p.ok("POST", "/api/files", upload(name, data))).file, saved = (await p.ok("PUT", url, { version, doc: { ...job.doc, ours: { ...job.doc.ours, file: file.id } } })).job; version = saved.version;
    expect([file.type, saved.doc.ours.file, (await p.get(`/api/files/${file.id}`)).status], type).toEqual([type, file.id, 200]);
  }
  for (const [name, data] of [["page.html", "<!doctype html><script>1</script>"], ["scan.pdf", "MZ\0\0"], ["empty.txt", ""]]) expect((await p.post("/api/files", upload(name, data))).status, name).toBeGreaterThanOrEqual(400);
});
