"use client";
import { type ReactNode, useMemo, useState } from "react";
import { Plat } from "@/client/plat";
import { ft, land, ratio } from "@/product/look";
import type { SceneSide } from "@/product/scene";
import { CALL, type Pair, turned } from "./scene";

const at = 21, from = 10, to = 24;
const says = (s: SceneSide) => (s.call === CALL && s.tract === 1 ? "Call 7" : "");
/** The two sample deeds, with one figure of the neighbor's deed free to change. Everything is worked out by the product's own engine. */
export function Hero({ pair, children }: { pair: Pair; children: ReactNode }) {
  const [deg, setDeg] = useState(at), seen = useMemo(() => turned(pair, deg), [pair, deg]), box = useMemo(() => { const b = [from, at, to].map((d) => turned(pair, d)!.scene.box); return { x0: Math.min(...b.map((x) => x.x0)), y0: Math.min(...b.map((x) => x.y0)), x1: Math.max(...b.map((x) => x.x1)), y1: Math.max(...b.map((x) => x.y1)) }; }, [pair]);
  if (!seen) return null;
  const { clash, scene, off } = seen, long = pair.theirs.calls.filter((c) => !c.tie).reduce((s, c) => s + Number(c.distance[0]?.n ?? 0), 0);
  const verdict = clash.agree ? "The deeds agree." : clash.overlap > 0 ? `Both deeds claim the same ${land(clash.overlap)}.` : `Neither deed covers ${land(clash.gap)} between them.`;
  return (
    <div className="hero">
      <div className="hero-words">{children}</div>
      <div className="hero-plat"><Plat scene={{ ...scene, box }} label={`Hill Tract and Creek Tract drawn from their deeds. ${verdict}`} says={says} hot={{ tract: 1, call: CALL }} tools={false} pad={30} /></div>
      <div className="slip">
        <p>From the Creek Tract deed</p>
        <p className="deed">...to an old oak; thence with the same South <b>{deg} degrees</b> 00 minutes West 210.0 feet to an iron pin...</p>
        <label htmlFor="deg">Change the figure in call 7</label>
        <input id="deg" type="range" min={from} max={to} step={1} value={deg} aria-valuetext={`${deg} degrees. ${verdict}`} onChange={(e) => setDeg(Number(e.target.value))} />
        <p className={`slip-says ${clash.agree ? "ok" : clash.overlap > 0 ? "both" : "none"}`}><b>{verdict}</b> Creek Tract closes {ft(off)} off, {off < 0.05 ? "as good as shut" : ratio(long / off)}.</p>
      </div>
    </div>
  );
}
