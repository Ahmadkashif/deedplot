"use client";
import { type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { P } from "@/engine";
import { type Box, round, type Scene, type SceneSide } from "@/product/scene";

export type Hot = { tract: number; call: string } | null;
export type PlatProps = {
  scene: Scene; label: string; hot?: Hot; onPick?: (h: Hot) => void;
  /** Zooms here when it changes. */ focus?: { box: Box; key: string } | null;
  /** The lines as they would be with a possible cause put right. */ ghost?: Scene | null;
  /** What to write on a line. */ says?: (s: SceneSide) => string;
  tools?: boolean; pad?: number;
};
const W0 = 800, H0 = 560, r1 = (n: number) => Math.round(n * 10) / 10;
type View = { cx: number; cy: number; k: number };
const fit = (b: Box, w: number, h: number, pad: number): View => ({ cx: (b.x0 + b.x1) / 2, cy: (b.y0 + b.y1) / 2, k: Math.min((w - 2 * pad) / Math.max(b.x1 - b.x0, 0.5), (h - 2 * pad) / Math.max(b.y1 - b.y0, 0.5)) });

/** Breaks a name into lines of about `max` letters, never inside a word. */
const wrap = (name: string, max: number) => name.split(" ").reduce<string[]>((l, x) => (l.length && `${l.at(-1)} ${x}`.length <= max ? [...l.slice(0, -1), `${l.at(-1)} ${x}`] : [...l, x]), []);

/** The drawing: our deed in solid blue, the neighbors in dashes, land claimed twice hatched in pink, land left out in amber. */
export function Plat({ scene, label, hot = null, onPick, focus, ghost, says, tools = true, pad = 44 }: PlatProps) {
  const frame = useRef<HTMLDivElement>(null), [size, setSize] = useState({ w: W0, h: H0 }), [moved, setMoved] = useState<View | null>(null), drag = useRef<{ x: number; y: number; v: View; far: boolean } | null>(null);
  useEffect(() => { const el = frame.current!, see = () => setSize({ w: el.clientWidth || W0, h: el.clientHeight || H0 }), o = new ResizeObserver(see); see(); o.observe(el); return () => o.disconnect(); }, []);
  const { w, h } = size, home = useMemo(() => fit(scene.box, w, h, pad), [scene.box, w, h, pad]), v = moved ?? home, zoomed = !!moved && moved.k > home.k * 1.01;
  // Only a new focus moves the view, so an edit doesn't jump the page about.
  const last = useRef<string | null>(null);
  useEffect(() => { const key = focus?.key ?? null; if (key === last.current) return; last.current = key; if (!focus) { setMoved(null); return; } const b = focus.box, m = Math.max(b.x1 - b.x0, b.y1 - b.y0, 10) * 0.18; setMoved(fit({ x0: b.x0 - m, y0: b.y0 - m, x1: b.x1 + m, y1: b.y1 + m }, w, h, 30)); }, [focus, w, h]);
  const zoom = (f: number, at?: P) => setMoved(() => { const k = Math.min(home.k * 400, Math.max(home.k * 0.4, v.k * f)), [px, py] = at ?? [w / 2, h / 2], gx = v.cx + (px - w / 2) / v.k, gy = v.cy - (py - h / 2) / v.k; return { k, cx: gx - (px - w / 2) / k, cy: gy + (py - h / 2) / k }; });
  const wheel = useRef(zoom); wheel.current = zoom;
  useEffect(() => { const el = frame.current!, on = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const r = el.getBoundingClientRect(); wheel.current(Math.exp(-e.deltaY / 300), [e.clientX - r.left, e.clientY - r.top]); }; el.addEventListener("wheel", on, { passive: false }); return () => el.removeEventListener("wheel", on); }, []);
  const at = ([x, y]: P): P => [r1((x - v.cx) * v.k + w / 2), r1(h / 2 - (y - v.cy) * v.k)], path = (pts: P[], close = false) => `M${pts.map((p) => at(p).join(" ")).join("L")}${close ? "Z" : ""}`;
  const down = (e: PointerEvent) => { if (e.button || e.pointerType === "touch" && !zoomed) return; drag.current = { x: e.clientX, y: e.clientY, v, far: false }; };
  const move = (e: PointerEvent<SVGSVGElement>) => { const g = drag.current; if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (!g.far && Math.hypot(dx, dy) < 5) return; if (!g.far) { g.far = true; e.currentTarget.setPointerCapture(e.pointerId); } setMoved({ ...g.v, cx: g.v.cx - dx / g.v.k, cy: g.v.cy + dy / g.v.k }); };
  const up = () => { setTimeout(() => { drag.current = null; }); };
  const per = round(110 / v.k), bar = per * v.k;
  const tags = scene.sides.filter((s) => s.n && !s.open).map((s) => {
    const a = at(s.pts[0]), b = at(s.pts.at(-1)!), px = Math.hypot(b[0] - a[0], b[1] - a[1]), m = at(s.mid), off = 13, q: P = [m[0] + s.inward[0] * off, m[1] - s.inward[1] * off], words = says?.(s) ?? "", full = words && px > words.length * 6.7 + 24; let turn = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (turn > 90 || turn <= -90) turn += 180;
    return { s, q: [r1(q[0]), r1(q[1])] as P, full, turn: r1(turn), words, on: hot?.tract === s.tract && hot.call === s.call, seen: q[0] > 4 && q[0] < w - 4 && q[1] > 4 && q[1] < h - 4 };
  });
  // A long label that would run across the name of a tract shrinks to its number.
const labels = scene.tracts.map((t, i) => {
    if (!t) return null; const q = at(t.middle), acres = t.acres === null ? [] : [`${t.acres.toFixed(2)} acres drawn`], few = t.acres === null ? [] : [`${t.acres.toFixed(2)} ac`];
    // How much room there is between the sides, left and right of the middle.
    const cuts = scene.sides.filter((x) => x.tract === i && !x.tie).flatMap((x) => x.pts.slice(1).flatMap((p, j) => { const c = at(x.pts[j]), d = at(p); return (c[1] > q[1]) === (d[1] > q[1]) ? [] : [Math.abs(c[0] + (q[1] - c[1]) / (d[1] - c[1]) * (d[0] - c[0]) - q[0])]; })), room = Math.min(w, ...cuts);
    const tries = [{ name: [t.name], acres }, { name: wrap(t.name, 11), acres: few }, { name: wrap(t.name, 6), acres: few }].map((o) => ({ ...o, q, half: Math.max(...o.name.map((n) => n.length * 4.3), ...o.acres.map((n) => n.length * 3.3)) }));
    return tries.find((o, j) => o.half + (j < 2 ? 20 : 0) <= room) ?? { ...tries[2], acres: [] };
  });
  const names = labels.flatMap((l) => (l ? [{ x0: l.q[0] - l.half - 6, x1: l.q[0] + l.half + 6, y0: l.q[1] - 16 - (l.name.length - 1) * 9, y1: l.q[1] + 6 + l.acres.length * 18 + (l.name.length - 1) * 9 }] : []));
  for (const t of tags) if (t.full) { const half = t.words.length * 3.3, c = Math.cos(t.turn * Math.PI / 180), n = Math.sin(t.turn * Math.PI / 180); for (let k = -1; k <= 1; k += 0.1) { const x = t.q[0] + k * half * c, y = t.q[1] + k * half * n; if (names.some((b) => x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1)) { t.full = false; break; } } }
  // Two long labels on lines that run close together would cover each other, so the later one shrinks to its number.
  const along = (t: (typeof tags)[number]): P[] => { const half = t.words.length * 3.3, a = t.turn * Math.PI / 180, out: P[] = []; for (let k = -half; k <= half; k += 7) out.push([t.q[0] + k * Math.cos(a), t.q[1] + k * Math.sin(a)]); return out; };
  tags.forEach((t, i) => { if (!t.full) return; const mine = along(t); if (tags.slice(0, i).some((u) => u.full && along(u).some((p) => mine.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 13)))) t.full = false; });
  const long = tags.flatMap((t) => (t.full ? along(t) : []));
  // Two numbers on a narrow strip would sit on top of each other, and a number can fall on a tract's name, so it slides along its own line.
  tags.forEach((t, i) => {
    if (t.full) return; const [a, b] = [at(t.s.pts[0]), at(t.s.pts.at(-1)!)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, from = t.q;
    const free = (q: P) => !tags.slice(0, i).some((u) => !u.full && Math.hypot(u.q[0] - q[0], u.q[1] - q[1]) < 15) && !long.some((p) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 11) && !names.some((n) => q[0] > n.x0 && q[0] < n.x1 && q[1] > n.y0 && q[1] < n.y1);
    for (let k = 0; k * 9 < L / 2; k++) for (const way of [1, -1]) { const q: P = [r1(from[0] + (b[0] - a[0]) / L * k * 9 * way), r1(from[1] + (b[1] - a[1]) / L * k * 9 * way)]; if (free(q)) { t.q = q; return; } }
  });
  return (
    <div className="plat">
      <div className="plat-frame" ref={frame}>
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label} style={{ touchAction: zoomed ? "none" : "pan-y" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <defs>
            <pattern id="both" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#ffc2d9" /><rect width="2.6" height="7" fill="#e5156b" /></pattern>
            <pattern id="none" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)"><rect width="8" height="8" fill="#ffedc2" /><rect width="1.6" height="8" fill="#b47a00" /></pattern>
          </defs>
          {scene.pieces.map((p, i) => <path key={`${p.kind}${i}`} className={p.kind} d={path(p.ring, true)} fill={`url(#${p.kind === "overlap" ? "both" : "none"})`} />)}
          {[...scene.sides].reverse().map((s, i) => { const on = hot?.tract === s.tract && hot.call === s.call && !!s.call; return <g key={i} className={`side ${s.tract ? "theirs" : "ours"} ${s.open ? "open" : ""} ${s.tie ? "tie" : ""} ${on ? "on" : ""}`}>{on && <path className="glow" d={path(s.pts)} />}<path className="ink" d={path(s.pts)} />{onPick && s.call && <path className="grab" d={path(s.pts)} onClick={() => { if (!drag.current?.far) onPick(on ? null : { tract: s.tract, call: s.call! }); }}><title>{says?.(s)}</title></path>}</g>; })}
          {ghost?.sides.map((s, i) => <path key={i} className="ghost" d={path(s.pts)} />)}
          {scene.corners.map((c, i) => { const q = at(c.at); return <circle key={i} className={`corner ${c.tract ? "theirs" : "ours"} ${c.start ? "start" : ""}`} cx={q[0]} cy={q[1]} r={c.start ? 5 : 3}><title>{c.says}</title></circle>; })}
          {tags.filter((t) => t.seen).map((t, i) => t.full ? <text key={i} className={`tag ${t.s.tract ? "theirs" : "ours"} ${t.on ? "on" : ""}`} transform={`translate(${t.q[0]} ${t.q[1]}) rotate(${t.turn})`} textAnchor="middle" dy="4">{t.words}</text> : <text key={i} className={`tag short ${t.s.tract ? "theirs" : "ours"} ${t.on ? "on" : ""}`} x={t.q[0]} y={t.q[1]} textAnchor="middle" dy="4">{t.s.n}</text>)}
          {labels.map((l, i) => l && <text key={i} className={`name ${i ? "theirs" : "ours"}`} x={l.q[0]} y={r1(l.q[1] - (l.name.length - 1) * 9)} textAnchor="middle">{l.name.map((n, j) => <tspan key={j} x={l.q[0]} dy={j ? 18 : 0}>{n}</tspan>)}{l.acres.map((n) => <tspan key={n} x={l.q[0]} dy="18" className="acres">{n}</tspan>)}</text>)}
          <g className="north" transform={`translate(${r1(w - 26)} 30)`}><path d="M0-16 6 6 0 2-6 6Z" /><text y="21" textAnchor="middle">N</text></g>
          <g className="scale" transform={`translate(16 ${r1(h - 16)})`}><path d={`M0-6V0H${r1(bar)}V-6`} /><text x={r1(bar + 8)} y="0">{per.toLocaleString("en-US")} ft</text></g>
        </svg>
      </div>
      {tools && <div className="plat-tools"><button type="button" onClick={() => zoom(1.5)} aria-label="Zoom in">+</button><button type="button" onClick={() => zoom(1 / 1.5)} aria-label="Zoom out">&minus;</button><button type="button" onClick={() => setMoved(null)} disabled={!moved}>See it all</button></div>}
    </div>
  );
}
export const Key = ({ gap = true, ghost = false, open = false }: { gap?: boolean; ghost?: boolean; open?: boolean }) => <ul className="key"><li><i className="k-ours" />Our deed</li><li><i className="k-theirs" />Neighbor&apos;s deed</li><li><i className="k-both" />Claimed by both</li>{gap && <li><i className="k-none" />Covered by neither</li>}{open && <li><i className="k-open" />Not in the deed</li>}{ghost && <li><i className="k-ghost" />If that call were misread</li>}</ul>;
