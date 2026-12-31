import type { Metadata } from "next";
import { product } from "@config";
import { Site } from "@/site/frame";
export const metadata: Metadata = { title: "Terms", description: "The terms for using DeedPlot." };
export default function Page() {
  return <Site><div className="wrap page prose"><h1>Terms</h1>
    <h2>What DeedPlot is</h2><p>DeedPlot is software that draws the words of deeds and compares them. It is not a survey, a title opinion or legal advice, and it does not decide who owns land.</p>
    <h2>What you need to do</h2><p>Check every call against the recorded deed. Have a licensed surveyor or attorney review a drawing or report before anyone signs, builds, records or relies on it.</p>
    <h2>Your account</h2><p>Keep your password to yourself. Owners decide who joins a workspace and what happens to its jobs.</p>
    <h2>Paying</h2><p>The free trial is {product.trialDays} days and needs no card. After that a plan is charged each month until you cancel. When a plan ends, your jobs stay readable and you can download them.</p>
    <h2>Your files</h2><p>They are yours. We use them only to run the service for you.</p>
    <h2>If something goes wrong</h2><p>We work to keep the drawings right and the service running, but we can&apos;t promise that either is free of mistakes. Tell us when you find one. To the extent the law allows, our responsibility is limited to what you paid in the last 12 months.</p>
    <h2>Changes</h2><p>If these terms change in a way that matters, we will tell workspace owners before the change starts.</p></div></Site>;
}
