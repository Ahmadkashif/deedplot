import { readDoc } from "@/product/doc";
import { pdf, type Person, upload } from "./helpers";

export const lot = { name: "Lot SECRET-A", tract: "Tract SECRET-A", text: "Beginning at a stone; thence N 10 E 100 feet; thence S 80 E 200 feet; thence S 10 W 100 feet; thence N 80 W 200 feet to the beginning." };
const job = async (p: Person) => `/api/jobs/${(await p.ok("POST", "/api/jobs", lot)).job.id}`;
const doc = readDoc({ name: "Stolen", ours: { id: "ours", name: "Stolen" } });

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/files/[id]/for-good": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}/for-good` },
  "/api/jobs/[id]": { make: job, change: { version: 1, doc, closed: true } },
  "/api/jobs/[id]/changes": { make: async (p) => `${await job(p)}/changes` },
  "/api/jobs/[id]/print": { make: async (p) => `${await job(p)}/print`, change: { what: "report" } },
  "/api/jobs/[id]/read": { make: async (p) => `${await job(p)}/read` },
  "/api/jobs/[id]/undo": { make: async (p) => `${await job(p)}/undo`, change: { version: 1 } },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/contact", "/api/billing/webhook", "/api/shared/[token]"];
