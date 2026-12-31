import Link from "next/link";
import { Hero } from "@/site/hero";
import { Site, Start } from "@/site/frame";
import { causes, heroPair, shared } from "@/site/sample";
import { court } from "@/site/score";

export default function Home() {
  return (
    <Site>
      <Hero pair={heroPair}><h1>Find the call where two deeds clash</h1><p>Paste a deed and its neighbor&apos;s. DeedPlot draws both on one sheet, hatches the land they both claim, and shows which calls disagree.</p><Start /></Hero>

      <section className="wrap band twice" aria-labelledby="twice"><h2 id="twice">Each shared line is written twice</h2>
        <p className="lead">Two neighbors, two deeds, often a century apart. DeedPlot matches the lines both deeds describe, even when one runs north and the other runs south.</p>
        <ol>{shared.map((s) => <li key={s.mine} className={s.differs ? "off" : ""}>
          <p className="deed"><b>Hill Tract, call {s.ours.numbers.join(", ")}</b>{s.ours.text}</p>
          <svg viewBox={`0 0 ${s.w} ${s.h}`} role="img" aria-label={s.differs ? `The two lines part. At the far end they are ${s.drift} apart.` : "The two lines lie on top of each other."}>{s.differs && <path className="wedge" d={s.wedge} />}<path className="mine" d={s.mine} /><path className="their" d={s.their} /></svg>
          <p className="deed"><b>Creek Tract, call {s.theirs.numbers.join(", ")}</b>{s.theirs.text}</p>
          <p className="verdict-line">{s.differs ? `${s.drift} apart at one end` : "Same line"}</p></li>)}</ol>
      </section>

      <section className="causes-band band" aria-labelledby="causes"><div className="wrap"><div><h2 id="causes">Was a figure misread?</h2><p className="lead">An old hand, a tired clerk, a poor copy. DeedPlot changes one figure at a time in both deeds and keeps every change that would make the clash go away. Here it tried {causes.tried.toLocaleString("en-US")} and {causes.list.length} fit.</p><p>These are possible causes, not answers. Look at the record, then decide. Your name and your reason go in the report.</p></div>
        <ol>{causes.list.map((c) => <li key={c.title}><h3>{c.title}</h3><dl><div><dt>{c.tract} closes now</dt><dd>{c.before} off</dd></div><div><dt>With that change</dt><dd className={c.better ? "good" : "bad"}>{c.after} off</dd></div></dl></li>)}</ol></div>
      </section>

      <section className="wrap band report-band" aria-labelledby="report"><figure><img src="/shots/report.png" width={918} height={1188} alt="First page of a boundary report: both tracts drawn to scale, the land both deeds claim hatched, and the pair of calls behind it" loading="lazy" /></figure>
        <div><h2 id="report">A report you can sign, or refuse to</h2><p>It lists each conflict, the land behind each pair of calls, every possible cause, and what you decided.</p>
          <dl><div><dt>PDF</dt><dd>The conflict report, and a plot of each deed with its closure and acres</dd></div><div><dt>DXF</dt><dd>One layer for each deed, the overlap and the gap, in feet, for your CAD program</dd></div><div><dt>CSV</dt><dd>Every call of every deed for a spreadsheet</dd></div><div><dt>Link</dt><dd>A private page for a client or attorney, which you can switch off</dd></div></dl></div>
      </section>

      <section className="wrap band open-band" aria-labelledby="open"><h2 id="open">When it can&apos;t read a figure, it says so</h2>
        <p className="deed strange">thence N 12&deg; E 2<mark>?</mark>0 poles to a chestnut, thence <mark>with the meanders of the creek</mark> to the beginning</p>
        <div><p>Old deeds are smudged, and creeks have no bearing. DeedPlot leaves those lines open and shows how far apart the ends are. It never fills them in for you.</p>
        <p>We read {court.n} descriptions printed in American court opinions, none of which it had seen. It could draw {court.whole} all the way round. The other {court.n - court.whole} had a call left open for a person. In at least {court.wrong} of the {court.whole} it had read a line wrong without saying so, so check every call against the deed. <Link prefetch={false} href="/method">See the test</Link></p></div>
      </section>

      <section className="wrap band last"><h2>Open the sample and move a line</h2><p>Three made-up jobs, no account needed. Paste your own deeds into it if you like. It is deleted after 24 hours.</p><Start /></section>
    </Site>
  );
}
