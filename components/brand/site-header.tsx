import Link from "next/link";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { InstallButton } from "@/components/pwa/pwa";

/** The logo mark: a cobalt clay tile with an "E" and a lemon spark in the corner. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative flex h-10 w-10 items-center justify-center rounded-[0.9rem] bg-primary font-display text-xl font-extrabold text-primary-foreground shadow-[0_3px_0_hsl(var(--primary-edge)),inset_0_2px_0_hsl(0_0%_100%/0.3)] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105",
        className,
      )}
    >
      E
      <span className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full border-2 border-card bg-tone-lemon" />
    </span>
  );
}

/**
 * Shared top bar: a floating clay bar with the logo on the left, page actions and the theme switch on the right.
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
      <div className="container mx-auto flex items-center justify-between gap-2 rounded-[1.4rem] border border-border/60 bg-card/85 px-2.5 py-2 shadow-soft backdrop-blur-xl sm:px-3">
        <Link href="/" aria-label="ExamAce home" className="group flex shrink-0 items-center gap-2.5 rounded-2xl pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <LogoMark />
          <span className={cn("font-display text-xl font-extrabold tracking-tight", compact && "hidden min-[400px]:inline")}>ExamAce</span>
        </Link>
        <nav className="flex min-w-0 items-center gap-1 sm:gap-2">
          {children}
          <InstallButton />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
