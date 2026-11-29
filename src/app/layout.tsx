import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import {Montserrat} from "next/font/google";
import {Lora} from "next/font/google";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
});

const lora = Lora({
  variable: "--font-lora",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Kinolandkarte",
  description: "Interaktive Kino-Karte für Deutschland – IMAX, 70mm, Dolby Atmos.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="de"
      className={` ${montserrat.variable} ${lora.variable} h-full antialiased`}
    >
      <body className="flex h-full min-h-full flex-col">
        <Navbar />
        <div className="relative flex-1">{children}</div>
      </body>
    </html>
  );
}
