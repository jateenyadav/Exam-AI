import Link from "next/link";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { InstallButton } from "@/components/pwa/pwa";

/** The logo mark: a filled answer bubble, the one a student shades on an OMR sheet. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-foreground/80 transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-hover:scale-[1.06]",
        className,
      )}
    >
      <span className="h-[18px] w-[18px] rounded-full bg-primary shadow-[0_0_16px_hsl(var(--primary)/0.65)] transition-transform duration-300 group-hover:scale-90" />
    </span>
  );
}

/** The word mark next to the bubble. */
export function Wordmark({ className }: { className?: string }) {
  return <span className={cn("font-display text-[17px] font-semibold tracking-[-0.03em]", className)}>ExamAce</span>;
}

/**
 * Shared top bar: a thin glass bar with the logo on the left, page actions and the theme switch on the right.
 * `compact` hides the word mark on very narrow phones (pages with three or more actions).
 */
export function SiteHeader({
  children,
  sticky = true,
  compact = false,
  className,
}: {
  children?: React.ReactNode;
  sticky?: boolean;
  compact?: boolean;
  className?: string;
}) {
  return (
    <header className={cn("z-50 px-3 pt-3 sm:px-4", sticky && "sticky top-0", className)}>
      <div className="container mx-auto flex h-14 items-center justify-between gap-2 rounded-full border border-border/80 bg-background/70 pl-3 pr-1.5 shadow-[0_10px_30px_-20px_hsl(var(--clay-drop)/0.6)] backdrop-blur-xl sm:pl-4">
        <Link href="/" aria-label="ExamAce home" className="group flex min-h-10 min-w-10 shrink-0 items-center gap-2.5 rounded-full pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <LogoMark />
          <Wordmark className={cn(compact && "hidden min-[400px]:inline")} />
        </Link>
        <nav className="flex min-w-0 items-center gap-1 sm:gap-1.5">
          {children}
          <InstallButton />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
