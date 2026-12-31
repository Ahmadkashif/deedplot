import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { product } from "@config";
import "./globals.css";

const text = localFont({ src: "../fonts/national-park.woff2", weight: "200 800", variable: "--text", display: "swap" });
// Only for the words of a deed, as they come off the typewriter.
const deed = localFont({ src: "../fonts/courier-prime.woff2", weight: "400", variable: "--deed", display: "swap", preload: false });

export function generateMetadata(): Metadata {
  const description = "For boundary surveyors and title examiners. Paste two neighboring deeds, see both drawn on one sheet, and find the calls that make them clash.";
  return {
    metadataBase: new URL(process.env.APP_URL || `http://127.0.0.1:${process.env.PORT || product.port}`),
    title: { default: `${product.name}: find the call where two deeds clash`, template: `%s | ${product.name}` }, description,
    openGraph: { siteName: product.name, type: "website", description, images: [{ url: "/share.png", width: 1200, height: 630, alt: "Two parcels drawn in blue, with the land both deeds claim hatched in pink" }] },
    twitter: { card: "summary_large_image" },
  };
}
// The public address is set when the server starts, not when it is built.
export const dynamic = "force-dynamic";
export const viewport: Viewport = { themeColor: "#22308a" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${text.variable} ${deed.variable}`}><body>{children}</body></html>;
}
