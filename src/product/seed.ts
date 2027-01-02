import type { Scoped } from "../server/scoped.ts";
import { bend, church, creek, ferry, hill, landing } from "./deeds.ts";
import { type Doc, readDoc, toDeed, toNeighbor } from "./doc.ts";
import { addJob } from "./jobs.ts";

/** The job on the website: Creek's line crosses into Hill over one call, and Church fits, though its last call has no figures. */
export const hillJob = (): Doc => readDoc({
  name: "Hill Tract, Sample Mill Road", place: "Sample County", client: "Sample Title Office", ref: "SAMPLE-101",
  ours: toDeed("ours", "Hill Tract", hill, { source: "Sample Deed Book 000, page 14" }),
  neighbors: [toNeighbor(toDeed("n1", "Creek Tract", creek, { source: "Sample Deed Book 000, page 88" })), { ...toNeighbor(toDeed("n2", "Sample Church lot", church, { source: "Sample Deed Book 00, page 3" })), join: { a: "start", b: "start", turn: 0, by: "Lee Sample (made up)", on: "2026-12-14" }, finding: { what: "none", reason: "The two lines are within a tenth of a foot. The church deed is in poles, so that is only rounding.", by: "Lee Sample (made up)", on: "2026-12-14", at: "" } }],
});
export const ferryJob = (): Doc => readDoc({ name: "Ferry Lot and Landing Lot", place: "Sample County", ref: "SAMPLE-102", ours: toDeed("ours", "Ferry Lot", ferry, { source: "Sample Deed Book 000, page 40" }), neighbors: [toNeighbor(toDeed("n1", "Landing Lot", landing, { source: "Sample Deed Book 000, page 61" }))] });
export const bendJob = (): Doc => readDoc({ name: "Bend Farm, one side along the water", place: "Sample County", ref: "SAMPLE-103", ours: toDeed("ours", "Bend Farm", bend, { source: "Sample Deed Book 0, page 7" }) });

/** Fills a sample workspace. Used by "try it with sample data" and by `npm run seed`. Every tract, road and name is made up. */
export function seedSample({ data }: { id: string; data: Scoped }) { for (const d of [bendJob(), ferryJob(), hillJob()]) addJob(data, d); }
