import { changesTo, getJob } from "@/product/jobs";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => ({ changes: changesTo(ws, getJob(ws.data, params.id).id) }));
