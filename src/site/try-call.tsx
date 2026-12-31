"use client";
import { useMemo, useState } from "react";
import { azimuth, feet, missing } from "@/engine";
import type { DocCall } from "@/product/doc";
import { ft, sayCall } from "@/product/look";
import { readOne } from "@/product/one";

const some = ["N 12 1/2 E 40 poles to a stone", "South forty-five degrees and ten minutes West six chains and twenty links", "S. 71° 30' E. 318 2/10 vrs. to a stake", "northerly along the creek 300 feet", "S 8S° W 100 feet"];
/** One line of a deed, typed by the visitor and read by the product's own reader. */
export function TryCall() {
  const [text, setText] = useState(some[0]), got = useMemo(() => readOne(text), [text]), lacks = got ? missing(got as DocCall) : [], b = got?.bearing, L = got?.distance.length ? feet(got.distance) : 0;
  const az = b ? azimuth(b) * Math.PI / 180 : 0, x = Math.round(Math.sin(az) * 78 * 10) / 10, y = Math.round(-Math.cos(az) * 78 * 10) / 10;
  return (
    <div className="try-call">
      <div><div className="field"><label htmlFor="one">One line from a deed</label><input id="one" className="deed" value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /></div>
        <p>Or read one of these:</p><ul className="tries">{some.map((s) => <li key={s}><button type="button" className="linklike deed" onClick={() => setText(s)}>{s}</button></li>)}</ul></div>
      <div className="dial"><svg viewBox="-100 -100 200 200" role="img" aria-label={b ? `A line running ${sayCall(got as DocCall)}` : "No direction to draw"}><circle r="92" />{Array.from({ length: 36 }, (_, i) => <path key={i} className="tick-mark" d="M0-92V-86" transform={`rotate(${i * 10})`} />)}{([["N", 0, -72], ["E", 78, 5], ["S", 0, 82], ["W", -78, 5]] as const).map(([c, cx, cy]) => <text key={c} x={cx} y={cy} textAnchor="middle">{c}</text>)}{b && <><path className="run" d={`M0 0L${x} ${y}`} /><circle className="end" cx={x} cy={y} r="5" /></>}<circle className="end" r="4" /></svg></div>
      <div aria-live="polite">{!got ? <p>This doesn&apos;t read as one line of a deed. DeedPlot would leave it for you to type.</p> : <><p className="read-as">{sayCall(got as DocCall)}</p>{L > 0 && got.distance.some((p) => p.unit !== "ft") && <p>That is {ft(L)}.</p>}{lacks.length > 0 && <p className="warn">The {lacks.join(" and ")} {lacks.length > 1 ? "are" : "is"} left open. You fill it in; nothing is guessed.</p>}{got.notes.map((n) => <p key={n}>{n}</p>)}</>}</div>
    </div>
  );
}
