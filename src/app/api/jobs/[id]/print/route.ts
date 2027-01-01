import { z } from "zod";
import { getJob } from "@/product/jobs";
import { print, prints } from "@/product/print";
import { api, download } from "@/server/api";
import { limit } from "@/server/limit";
import { today } from "@/server/zone";

// Allowed after a trial ends: people can always get their finished papers out.
export const POST = api(async ({ ws, params, body }) => {
  const { what, deed } = await body(z.object({ what: z.enum(prints), deed: z.string().max(40).optional() }));
  limit(`print:${ws.userId}`, 60, 600);
  const j = getJob(ws.data, params.id), out = await print(what, j.doc, today(ws), ws.name, deed);
  ws.record("job.printed", j.name, undefined, out.name);
  return download(out.data as BodyInit, out.name, out.type);
}, { always: true });
