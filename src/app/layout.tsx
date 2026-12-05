import type { Metadata } from "next";
import { Fraunces, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { sectionColorCss } from "@/lib/sections";

// Source Serif for reading, Fraunces for titles.
const sourceSerif = Source_Serif_4({ variable: "--font-source-serif", subsets: ["latin"] });
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Lifely",
  description: "Life admin, all in one place",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sourceSerif.variable} ${fraunces.variable}`}>
      <head>
        {/* Each category's pastel colors, from src/config/lifely.ts */}
        <style>{sectionColorCss()}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}
