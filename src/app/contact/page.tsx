import type { Metadata } from "next";
import { ContactForm } from "@/client/contact";
import { Gate } from "@/site/frame";
export const metadata: Metadata = { title: "Contact", description: "Write to DeedPlot." };
export default function Page() { return <Gate title="Write to us"><p>A question, a call it read wrong, or a unit you need. Send the words of the call, not the client&apos;s name.</p><ContactForm /></Gate>; }
