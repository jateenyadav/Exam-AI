import Link from "next/link";
import { WifiOff, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppBar, Eyebrow } from "@/components/paper/kit";
import "@/components/paper/paper.css";

export const metadata = { title: "Offline · ExamAce" };

/** Shown when a page isn't saved for offline use yet. */
export default function OfflinePage() {
  return (
    <div className="flex min-h-[100svh] flex-col">
      <AppBar sticky={false} />
      <main className="pp-band flex flex-1 items-center">
        <div className="mx-auto w-full max-w-[640px] px-5 py-16 sm:px-8 sm:py-24">
          <div className="pp-rise">
            <Eyebrow>
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-3.5 w-3.5" aria-hidden /> No connection
              </span>
            </Eyebrow>
            <h1 className="mt-5 text-[clamp(2.75rem,10vw,5rem)] font-semibold leading-[0.92] tracking-[-0.05em]">
              You&apos;re <span className="font-serif-i font-normal">offline</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-muted-foreground">
              You can still practise. Papers come from the built-in question bank and MCQs are marked on your phone. Written answers are saved, and you can have them marked when you&apos;re back online.
            </p>
          </div>
          <div className="pp-rise mt-10 flex flex-col gap-3 sm:flex-row" style={{ ["--d" as string]: 160 }}>
            <Button asChild size="lg" className="h-14 px-7 text-base">
              <Link href="/setup?quick=1">
                <Zap aria-hidden />
                Start Quick 10
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-14 px-7 text-base">
              <Link href="/review">Review flashcards</Link>
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
