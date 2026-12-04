import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Bricolage_Grotesque, Figtree } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaSetup } from "@/components/pwa/pwa";
import { siteUrl } from "@/lib/site";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: "100 900",
});
// Clay Quest type: chunky Bricolage Grotesque for headings, round and very readable Figtree for text.
const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["500", "700", "800"] });
const figtree = Figtree({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "ExamAce: CBSE and JEE mock tests that level you up",
  description:
    "Fresh CBSE and JEE papers in the real pattern, marked in minutes. Earn XP, keep your streak and turn every mistake into a flashcard.",
  applicationName: "ExamAce",
  metadataBase: new URL(siteUrl()),
  keywords: ["CBSE mock test", "JEE Mains mock test", "JEE Advanced practice", "Class 11", "Class 12", "Physics", "Chemistry", "Maths", "exam practice app"],
  openGraph: {
    title: "ExamAce: CBSE and JEE mock tests that level you up",
    description: "Fresh papers in the real pattern, marked in minutes. XP, streaks, a tutor for every mistake. Works offline.",
    type: "website",
    siteName: "ExamAce",
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "ExamAce", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF5EA" },
    { media: "(prefers-color-scheme: dark)", color: "#17120F" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${figtree.variable} ${display.variable} ${geistSans.variable} ${geistMono.variable} font-[family-name:var(--font-sans)] antialiased`}
      >
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <div aria-hidden className="clay-backdrop">
            <span />
            <span />
            <span />
          </div>
          {children}
          <Toaster />
          <PwaSetup />
        </ThemeProvider>
      </body>
    </html>
  );
}
