"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, WifiOff, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

// One shared install prompt for the whole app.
let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}
function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
}

/** Registers the service worker (production only) and keeps the install prompt for later. */
export function PwaSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => undefined);
      // Once the worker controls the page, load the lazy parts once so they're cached for offline use:
      // the question bank (offline papers) and the 3D tower.
      navigator.serviceWorker.ready
        .then(() => new Promise((r) => setTimeout(r, 4000)))
        .then(() => Promise.all([import("@/lib/paper-generator/question-bank"), import("@/lib/clay/tower-engine")]))
        .catch(() => undefined);
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      deferred = e as InstallEvent;
      emit();
    };
    const onInstalled = () => {
      deferred = null;
      emit();
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return <OfflinePill />;
}

/** "Install app": the browser's own prompt where there is one, step-by-step help on iPhone. */
export function InstallButton() {
  const canPrompt = useSyncExternalStore(subscribe, () => Boolean(deferred), () => false);
  const [ios, setIos] = useState(false);
  const [help, setHelp] = useState(false);
  useEffect(() => setIos(isIos() && !isStandalone()), []);
  if (!canPrompt && !ios) return null;
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="h-10 px-3"
        onClick={async () => {
          if (deferred) {
            await deferred.prompt();
            await deferred.userChoice.catch(() => null);
            deferred = null;
            emit();
          } else setHelp(true);
        }}
      >
        <Download aria-hidden />
        <span className="hidden sm:inline">Install app</span>
        <span className="sr-only sm:hidden">Install app</span>
      </Button>
      {help && (
        <div role="dialog" aria-label="Install ExamAce" className="fixed inset-x-3 bottom-3 z-[90] mx-auto max-w-md rounded-[1.5rem] bg-card p-5 shadow-lift">
          <button onClick={() => setHelp(false)} className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
          <p className="font-display text-lg font-extrabold">Add ExamAce to your home screen</p>
          <ol className="mt-2 space-y-1.5 text-sm text-muted-foreground">
            <li className="flex items-center gap-2">
              1. Tap <Share className="h-4 w-4 text-primary" aria-label="Share" /> at the bottom of Safari
            </li>
            <li>2. Choose &ldquo;Add to Home Screen&rdquo;</li>
            <li>3. Tap &ldquo;Add&rdquo;. It opens full screen and works offline.</li>
          </ol>
        </div>
      )}
    </>
  );
}

function OfflinePill() {
  const online = useSyncExternalStore(
    (l) => {
      window.addEventListener("online", l);
      window.addEventListener("offline", l);
      return () => {
        window.removeEventListener("online", l);
        window.removeEventListener("offline", l);
      };
    },
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div role="status" className="no-print fixed bottom-3 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-4 py-2 text-sm font-bold text-background shadow-lift">
      <WifiOff className="h-4 w-4" aria-hidden />
      Offline: papers come from the built-in question bank
    </div>
  );
}
