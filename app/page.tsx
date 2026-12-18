import "@/components/landing/landing.css";
import { Preloader } from "@/components/landing/preloader";
import { SmoothScroll } from "@/components/landing/smooth-scroll";
import { CursorRing } from "@/components/landing/cursor";
import { LandingNav } from "@/components/landing/landing-nav";
import { Hero } from "@/components/landing/hero";
import { Story } from "@/components/landing/story";
import { VelocityMarquee } from "@/components/landing/velocity-marquee";
import { Statement } from "@/components/landing/statement";
import { FeatureStack } from "@/components/landing/stack";
import { Catalogue } from "@/components/landing/catalogue";
import { Progression } from "@/components/landing/progression";
import { Closing } from "@/components/landing/closing";

/**
 * ExamAce landing. Ink & Paper: blue ballpoint ink on graphite, the red pen that marks, a yellow highlighter.
 * Order: preloader, full-screen ink hero, the pinned paper that plays as you scroll, velocity bands,
 * the giant statement, five stacking feature cards, the sideways exam catalogue, XP, the close.
 */
export default function Home() {
  return (
    <div className="overflow-x-clip">
      <Preloader />
      <SmoothScroll />
      <CursorRing />
      <LandingNav />
      <main>
        <Hero />
        <Story />
        <VelocityMarquee />
        <Statement />
        <FeatureStack />
        <Catalogue />
        <Progression />
      </main>
      <Closing />
    </div>
  );
}
