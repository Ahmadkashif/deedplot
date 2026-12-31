import type { Metadata } from "next";
import { NewJobForm } from "@/client/app/new-job";
import { pageWorkspace } from "@/server/page";
export const metadata: Metadata = { title: "Start a job" };
export default async function Page() { await pageWorkspace(); return <><h1>Start a job</h1><p className="under">Begin with your own deed. You add the neighbor&apos;s next.</p><NewJobForm /></>; }
