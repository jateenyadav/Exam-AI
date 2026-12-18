import { RouteCurtain } from "@/components/motion/route-curtain";
import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Instrument_Serif } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaSetup } from "@/components/pwa/pwa";
import { siteUrl } from "@/lib/site";
import { MotionProvider } from "@/components/motion/motion-provider";

// Motion hides content only from JS. Without JS this puts every reveal back in its final state.
const NO_JS_REVEAL = "<style>[data-reveal]{opacity:1!important;transform:none!important;filter:none!important}.marker-sweep{background-size:100% 100%!important}</style>";
// The hero's words wait for the entrance script instead of flashing; after 1.6 s they show whatever happens.
const ENTER_GATE = "var d=document.documentElement;d.classList.add('ea-enter');try{if(sessionStorage.getItem('ea-pre'))d.classList.add('ea-nopre')}catch(e){}setTimeout(function(){d.classList.add('ea-enter-done')},1600)";

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-sans",
  weight: "100 900",
});
// Ink & Paper type: Geist for everything you read and tap, Instrument Serif italic for the few words a teacher
// would underline, Geist Mono for labels, timers and marks.
const serif = Instrument_Serif({ subsets: ["latin"], variable: "--font-serif", display: "swap", weight: "400", style: ["italic", "normal"] });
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
  // Graphite (dark) is the default: students practise at night and the paper-white question cards read best on it.
  themeColor: "#08090C",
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
      <head>
        <script dangerouslySetInnerHTML={{ __html: ENTER_GATE }} />
      </head>
      <body
        className={`${geistSans.variable} ${serif.variable} ${geistMono.variable} font-[family-name:var(--font-sans)] antialiased`}
      >
        <noscript dangerouslySetInnerHTML={{ __html: NO_JS_REVEAL }} />
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
          <div aria-hidden className="clay-backdrop" />
          <MotionProvider>{children}</MotionProvider>
          <RouteCurtain />
          <Toaster />
          <PwaSetup />
        </ThemeProvider>
      </body>
    </html>
  );
}
