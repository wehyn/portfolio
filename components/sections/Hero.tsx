import Image from "next/image";
import { siteConfig } from "@/data/site";

function Portrait() {
  return (
    <div className="portrait mx-auto">
      {/* data-tilt: InteractionEffects leans the disc toward the pointer */}
      <div className="portrait-tilt" data-tilt>
        <div className="portrait-disc">
          <div className="portrait-clip">
            <Image
              src="/images/memoji.png"
              alt="Wayne Garcia's Memoji portrait"
              width={283}
              height={354}
              priority
              sizes="(max-width: 1023px) 240px, 384px"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Hero() {
  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      className="story-panel glow-hero relative isolate px-5 pb-16 pt-28 sm:px-8 lg:px-16 lg:py-10"
    >
      <div className="mx-auto grid min-h-[calc(100dvh-8rem)] max-w-[1440px] items-center gap-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-12">
        <div className="max-w-2xl">
          <h1
            id="hero-heading"
            data-parallax
            className="animate-hero-fade-up font-display text-[clamp(3.5rem,7.5vw,7.5rem)] font-semibold leading-[0.92] tracking-[-0.065em] text-text-primary"
          >
            Wayne{" "}
            <span className="mt-2 block">Garcia</span>
          </h1>

          <p className="animate-hero-bio-up mt-7 max-w-lg text-base leading-7 text-text-secondary sm:text-lg">
            {siteConfig.bio}
          </p>
        </div>

        <div className="animate-hero-scale-in pt-10 lg:pt-0">
          <Portrait />
        </div>
      </div>

      <span
        aria-hidden="true"
        className="absolute bottom-11 left-16 hidden items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-text-muted lg:inline-flex"
      >
        Scroll <i className="scroll-cue-line" />
      </span>
    </section>
  );
}
