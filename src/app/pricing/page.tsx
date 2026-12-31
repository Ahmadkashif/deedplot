import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Site, Start } from "@/site/frame";
export const metadata: Metadata = { title: "Pricing", description: "Two plans, by how many jobs you have open at once." };
const room = (mb: number) => (mb < 1000 ? `${mb} MB` : `${mb / 1000} GB`);
export default function Page() {
  return <Site here="/pricing"><div className="wrap page"><h1>One price for the office, not for each deed</h1><p className="lead">Every plan does the whole job: reading, drawing, conflicts, reports and CAD files. You pay for how many jobs are open at once. Close a job and it stops counting, but stays yours to read.</p>
    <ul className="plans">{[product.trial, ...product.plans].map((p) => <li key={p.id}><h2>{p.name}</h2><b>${p.monthly}</b><p>{p.monthly ? "a month, stop any month" : `${product.trialDays} days, no card`}</p><ul><li>{p.limits["open jobs"]} open jobs</li><li>{p.limits.members} people</li><li>{room(p.limits.storageMb)} for scans</li></ul></li>)}</ul>
    <section className="band faq"><div><h3>What happens when the trial ends?</h3><p>You can still open, print and download everything. You need a plan to make changes.</p></div><div><h3>Is there a charge for each deed?</h3><p>No. Read the same deed as often as you like, and add up to 12 neighbors to a job.</p></div><div><h3>Does my client need an account?</h3><p>No. A private link opens the drawing and the findings, and you can switch it off.</p></div><div><h3>Can I cancel?</h3><p>Yes, any month. Your jobs stay readable, and you can download them all at once.</p></div></section>
    <section className="band last"><h2>See it before you sign up</h2><p>The sample jobs open without an account.</p><Start /><p><Link prefetch={false} href="/contact">Ask us something</Link></p></section></div></Site>;
}
