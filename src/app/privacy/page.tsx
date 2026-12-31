import type { Metadata } from "next";
import Link from "next/link";
import { Site } from "@/site/frame";
export const metadata: Metadata = { title: "Privacy", description: "What DeedPlot keeps, why, and how to remove it." };
export default function Page() {
  return <Site><div className="wrap page prose"><h1>Privacy</h1><p>Deeds are mostly public. Your work on them isn&apos;t. This is what we keep and what we do with it.</p>
    <h2>What we keep</h2><ul><li>Your name, email address and a scrambled form of your password.</li><li>Your jobs: the words of deeds, calls, notes, decisions and scans.</li><li>A history of who changed what, so your office can check it.</li><li>The network address behind a request, for a short time, to stop people guessing passwords.</li></ul>
    <h2>What we don&apos;t do</h2><ul><li>We don&apos;t sell or share your jobs, or use them to train anything.</li><li>We don&apos;t send scans to a reading service. Your own browser reads them.</li><li>We don&apos;t use advertising or tracking cookies. One cookie keeps you signed in.</li></ul>
    <h2>Who else handles it</h2><p>If you pay, Stripe handles the card and we never see its number. An email provider delivers messages such as password resets.</p>
    <h2>Private links</h2><p>A private link shows one job to anyone who has it. It ends on the date shown when you make it, and you can switch it off at any time.</p>
    <h2>Removing it</h2><p>Delete a job and its scans go with it. Owners can download or delete a whole workspace under Settings. You can delete your account under Account. A sample workspace is deleted after 24 hours. <Link prefetch={false} href="/contact">Write to us</Link> with any question.</p></div></Site>;
}
