import type { Metadata } from "next";
import { Site, Start } from "@/site/frame";
import { TryCall } from "@/site/try-call";
export const metadata: Metadata = { title: "How it works", description: "From two deeds to a signed conflict report, step by step." };
const steps: [string, string, string, string][] = [
  ["Put in a deed", "Paste the description, type it call by call, or attach a scan and let your own browser read the page. The drawing grows beside the words as you type.", "new", "A pasted deed on the left and its drawing on the right"],
  ["Check every call", "Each call sits next to the words it came from. Fix one and give the reason. If a figure is missing, the line stays open until you fill it in.", "calls", "The list of calls of one tract, with one call open for editing"],
  ["Add the neighbor", "DeedPlot lines the two deeds up by the lines and corners they share, and tells you why it chose that spot. Confirm it, or pick another corner yourself.", "lineup", "Two tracts lined up, with the reasons listed"],
  ["Look at the clash", "The land both deeds claim is hatched. Under it are the calls behind it, how far they drift, and every single figure that could explain it.", "clash", "The conflict screen: the overlap, the calls behind it and the possible causes"],
  ["Decide and take it with you", "Write down which line holds, or that it needs field work. Then download the report, the plots, the CAD drawing or the calls.", "report", "The list of files to download from a job"],
];
export default function Page() {
  return <Site here="/how-it-works"><div className="wrap page"><h1>From two deeds to a report</h1><p className="lead">Try the reader first. It is the same one that reads your deeds.</p><TryCall />
    <ol className="steps">{steps.map(([t, p, pic, alt], i) => <li key={t}><div><h2>{i + 1}. {t}</h2><p>{p}</p></div><img src={`/shots/step-${pic}.png`} width={1280} height={860} alt={alt} loading="lazy" /></li>)}</ol>
    <section className="band last"><h2>Do it with the sample</h2><p>One clash, one lot by the water and one pair that no single figure explains.</p><Start /></section></div></Site>;
}
