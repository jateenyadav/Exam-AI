"use client";

import { motion } from "framer-motion";
import { Flag, Flame, Gem, Layers, Lock, Medal, Shapes, Target, TrendingUp, Zap, type LucideIcon } from "lucide-react";
import type { Badge, BadgeKey } from "@/lib/progress";
import { cn } from "@/lib/utils";

export const BADGE_LOOK: Record<BadgeKey, { icon: LucideIcon; tile: string }> = {
  first: { icon: Flag, tile: "bg-tone-sky text-ink" },
  five: { icon: Layers, tile: "bg-tone-teal text-ink" },
  ten: { icon: Medal, tile: "bg-primary text-primary-foreground" },
  eighty: { icon: Target, tile: "bg-tone-pink text-ink" },
  ninetyfive: { icon: Gem, tile: "bg-tone-sky text-ink" },
  streak3: { icon: Flame, tile: "bg-tone-amber text-ink" },
  streak7: { icon: Zap, tile: "bg-tone-lemon text-ink" },
  allround: { icon: Shapes, tile: "bg-tone-green text-ink" },
  comeback: { icon: TrendingUp, tile: "bg-tone-coral text-ink" },
};

/** A shelf of badge stickers. Earned ones are full colour; locked ones show what's left to do. */
export function BadgeShelf({ badges }: { badges: Badge[] }) {
  return (
    <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-9">
      {badges.map((b, i) => {
        const look = BADGE_LOOK[b.key];
        const Icon = b.earned ? look.icon : Lock;
        return (
          <motion.li
            key={b.key}
            initial={{ opacity: 0, scale: 0.6, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: 0.05 * i }}
            className="group flex flex-col items-center text-center"
            title={`${b.name}: ${b.how}`}
          >
            <span
              className={cn(
                "relative flex h-14 w-14 items-center justify-center rounded-[1.1rem] transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-[-6deg]",
                b.earned ? `${look.tile} shadow-[0_4px_0_hsl(var(--foreground)/0.18),inset_0_2px_0_hsl(0_0%_100%/0.35)]` : "clay-well text-muted-foreground",
              )}
            >
              <Icon className="wiggle h-6 w-6" strokeWidth={2.4} aria-hidden />
            </span>
            <span className={cn("mt-2 text-xs font-bold leading-tight", !b.earned && "text-muted-foreground")}>{b.name}</span>
            <span className="text-xs leading-tight text-muted-foreground">{b.earned ? "Earned" : b.progress}</span>
          </motion.li>
        );
      })}
    </ul>
  );
}
