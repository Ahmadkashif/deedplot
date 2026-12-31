import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "@/site/frame";
import { court, pairs as p } from "@/site/score";
export const metadata: Metadata = { title: "How we tested it", description: "What DeedPlot gets right, what it gets wrong, and how we counted." };
const pc = (a: number, b: number) => `${(100 * a / b).toFixed(a === b ? 0 : 1)}%`;
export default function Page() {
  return <Site here="/method"><div className="wrap page method"><h1>How we tested it</h1><p className="lead">Two tests: old descriptions from real court cases, and made-up neighbors with one planted mistake. Here is where it did well and where it didn&apos;t.</p>
    <section><h2>Reading real deeds</h2><div><p>We took {court.n} boundary descriptions from {court.cases} American court opinions that are in the public domain. We set them aside before the reader was finished, then ran them once.</p>
      <table className="result"><tbody><tr><th scope="row">Drawn all the way round</th><td><strong>{court.whole}</strong> of {court.n}</td></tr><tr><th scope="row">Left open, because a call could not be read or has no figures</th><td><strong>{court.n - court.whole}</strong> of {court.n}</td></tr><tr><th scope="row">Of those drawn, closing within 1 part in 100</th><td><strong>{court.closes}</strong> of {court.whole}</td></tr><tr><th scope="row">Of those drawn, with a line read wrong and no warning</th><td>at least <strong>{court.wrong}</strong> of {court.whole}</td></tr></tbody></table>
      <p>That last row matters most. We compared every drawing that did not close, or did not match the stated acres, with the printed words. We have since fixed what caused most of them, but we have no fresh set to prove it on, so we show the first result. These pages were scanned by machine and are full of printing errors. A clean copy should do better, but check each call either way.</p></div></section>
    <section><h2>Finding the clash</h2><div><p>We made {p.n.toLocaleString("en-US")} pairs of neighboring tracts and changed one figure in the neighbor&apos;s deed. The simple way is what you would do by hand: match the longest line that fits, then look for the call that stops one deed closing.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Results"><table className="result"><thead><tr><td /><th scope="col">DeedPlot</th><th scope="col">Simple way</th></tr></thead><tbody>
        <tr><th scope="row">Lined the two deeds up right</th><td>{pc(p.lined, p.n)}</td><td>{pc(p.linedSimple, p.n)}</td></tr>
        <tr><th scope="row">The planted mistake was on its list</th><td>{pc(p.found, p.n)}</td><td>{pc(p.alone, p.n)}</td></tr>
        <tr><th scope="row">It was the only call on the list</th><td>{pc(p.only, p.n)}</td><td>{pc(p.aloneOnly, p.n)}</td></tr></tbody></table></div>
      <p>The simple way wins the last row. When one deed fails to close, closure alone often points to one call. DeedPlot also asks whether your own deed could be the wrong one, so its list is longer. It shows both facts side by side and leaves the choice to you.</p><p>With no mistake planted, it raised a false alarm on {p.alarms} of {p.clean.toLocaleString("en-US")} pairs.</p></div></section>
    <section><h2>What this doesn&apos;t show</h2><div><p>The planted mistakes are of two kinds that we chose: one wrong figure, or two figures swapped. Real conflicts also come from moved corners, two surveys on different bearings, and lines nobody walked. No list of figures explains those. DeedPlot says when nothing fits.</p><p><Link prefetch={false} href="/help">What it reads and what it refuses</Link></p></div></section></div></Site>;
}
