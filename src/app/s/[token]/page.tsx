import type { Metadata } from "next";
import { MessageForm } from "@/client/app/message-form";
import { Logo } from "@/client/logo";
import { Key } from "@/client/plat";
import { SharedPlat } from "@/client/shared-plat";
import { deedsOf, readDoc } from "@/product/doc";
import { layout } from "@/product/export";
import type { JobRow } from "@/product/jobs";
import { acresOf, blame, causesOf, closing, headline, keyOf, sayCall, sayCause, stateOf, thinWords } from "@/product/look";
import { sceneOf } from "@/product/scene";
import { checkWords, count, findings, limits, long, say } from "@/product/words";
import { pageShare } from "@/server/page";

export const metadata: Metadata = { title: "Two deeds, one line", robots: "noindex, nofollow" };
/** What a client, a neighbor or an attorney sees. Never the office's notes, client name or scans. */
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row, workspaceName } = await pageShare<JobRow>("job", token);
  const d = readDoc(JSON.parse(row.doc)), { pairs, cross, tracts, ours } = layout(d), scene = sceneOf(tracts, pairs.map((p) => p.clash), cross);
  return (
    <main className="shared">
      <header><p className="soft">From {workspaceName}</p><h1>{d.name}</h1>{d.place && <p>{d.place}</p>}</header>
      {scene.sides.length > 0 && <div><SharedPlat scene={scene} label={`${deedsOf(d).map((x) => x.name).join(" and ")}, drawn from the deeds`} /><Key open={scene.sides.some((s) => s.open)} /></div>}
      {d.neighbors.map((n, i) => { const p = pairs[i], c = causesOf(d, n, p).found; return (
        <section key={n.id} aria-label={`${d.ours.name} and ${n.name}`}><h2>{d.ours.name} and {n.name}</h2><p className="lead">{headline(d, n, p)}</p>
          {p.unsure.length > 0 && <><p>{stateOf(p) === "part" ? "This is why:" : "This is not settled either:"}</p><ul className="dots">{p.unsure.map((w) => <li key={w}>{w}</li>)}</ul></>}{thinWords(p) && <p>{thinWords(p)}</p>}
          {p.fit && !p.confirmed && <p>The position of the two deeds is a suggestion. Nobody has confirmed it yet.</p>}
          {blame(d, n, p).map((b) => <p key={b.text}>{b.text}</p>)}
          {c.length > 0 && <details><summary>{count(c.length, "possible cause")}</summary><p>Each one is a possible cause, not a finding of error.</p><ul className="dots">{c.map((x) => { const t = sayCause(d, n, x), done = n.checks[keyOf(x)]; return <li key={keyOf(x)}>{t.title}. {t.closure}{done && ` ${say(checkWords, done.result).replace("I looked: t", "Checked: t")}.`}</li>; })}</ul></details>}
          {n.finding ? <p><b>{say(findings, n.finding.what)}.</b> {n.finding.reason} <span className="soft">{n.finding.by}{n.finding.on && `, ${long(n.finding.on)}`}</span></p> : <p className="soft">No decision has been made yet.</p>}
        </section>); })}
      {cross.length > 0 && <section aria-labelledby="between"><h2 id="between">Between the neighbors</h2>{cross.map((c) => <p key={c.text} className="lead">{c.text}</p>)}</section>}
      <section aria-labelledby="calls"><h2 id="calls">The calls</h2>{deedsOf(d).map((x, i) => { const drawn = i ? pairs[i - 1].theirs : ours, held = acresOf(drawn.plot), c = closing(x, drawn); return <details key={x.id}><summary>{x.name}{x.source && `, ${x.source}`}</summary><p>{held !== null && `${held.toFixed(2)} acres drawn. `}{drawn.plot.off ? `${c.title}${c.title.startsWith("It ends") ? `, ${c.fact}` : ""}.${c.more && ` ${c.more}`}` : "It can't be drawn all the way round."}</p><ol className="plain-calls">{x.calls.map((c) => <li key={c.id}>{sayCall(c)}{c.to && c.kind !== "close" && ` to ${c.to}`}</li>)}</ol></details>; })}</section>
      <section aria-labelledby="ask"><h2 id="ask">Write to {workspaceName}</h2><MessageForm token={token} /></section>
      <p className="small soft">{limits}</p>
      <p className="row small soft made"><Logo />Made with DeedPlot</p>
    </main>
  );
}
