import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { currentWorkspace } from "@/server/workspace";
import { words } from "../pdf-text";
import { Browser, signUp } from "./helpers";

let ws: unknown;
vi.mock("@/server/page", () => ({ pageWorkspace: async () => ws }));
afterEach(() => { vi.useRealTimers(); });

// In America the day in UTC is one ahead, in Tokyo one behind.
const CASES = [["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]];
test.each(CASES)("%s at %s: messages, links, reports and the export have the office's day", async (zone, now, day) => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
  const p = await signUp(), { job } = await p.ok("POST", "/api/jobs", { name: "Hill job", tract: "Lot 1" }); await p.ok("PUT", "/api/workspace/zone", { zone });
  const ask = () => p.ok("POST", "/api/shares", { kind: "job", id: job.id, do: "make" }), token = (await ask()).link.url.split("/s/")[1];
  await new Browser().ok("POST", `/api/shared/${token}`, { text: "Which papers do we need?" });
  db().prepare("update job_message set created_at = ?").run(new Date().toISOString()); // SQLite has its own clock
  db().prepare("update share set expires_at = ?, opened_at = ?").run(now.replace("2027", "2099"), now);
  expect((await ask()).link).toMatchObject({ until: day.replace("2027", "2099"), opened: day });
  ws = await currentWorkspace(new Headers({ cookie: [...p.cookies].map(([k, v]) => `${k}=${v}`).join("; ") }));
  const { default: Page } = await import("@/app/app/jobs/[id]/page"), page = await Page({ params: Promise.resolve({ id: job.id }), searchParams: Promise.resolve({}) });
  expect(page.props).toMatchObject({ today: day, zone });
  expect(page.props.messages).toMatchObject([{ text: "Which papers do we need?", on: day }]);
  const report = await words(new Uint8Array(await (await p.post(`/api/jobs/${job.id}/print`, { what: "report", today: "2020-02-02" })).arrayBuffer()));
  expect(report).toContain(`January ${Number(day.slice(8))}, 2027`); expect(report).not.toContain("February 2, 2020"); // A day from the browser counts for nothing.
  expect((await p.get("/api/workspace/export")).headers.get("content-disposition")).toContain(`export-${day}.zip`);
});
