import { PageTransition } from "@/components/motion/page-transition";

/** Re-mounts on every navigation, so each new page fades in. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
