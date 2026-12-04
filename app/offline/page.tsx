import Link from "next/link";
import { WifiOff, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/brand/site-header";

export const metadata = { title: "Offline · ExamAce" };

/** Shown when a page isn't saved for offline use yet. */
export default function OfflinePage() {
  return (
    <div className="min-h-screen">
      <SiteHeader sticky={false} />
      <main className="container mx-auto max-w-md px-4 py-16">
        <div className="clay p-8 text-center">
          <span className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-tone-sky text-ink shadow-[0_4px_0_hsl(var(--sky-fg))]">
            <WifiOff className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="text-3xl font-extrabold">You&apos;re offline</h1>
          <p className="mt-2 text-muted-foreground">
            You can still practise. Papers come from the built-in question bank and MCQs are marked on your phone. Written answers are saved, and you can have them marked when you&apos;re back online.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            <Link href="/setup?quick=1">
              <Button size="lg" className="w-full">
                <Zap aria-hidden />
                Start Quick 10
              </Button>
            </Link>
            <Link href="/review">
              <Button size="lg" variant="outline" className="w-full">Review flashcards</Button>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
