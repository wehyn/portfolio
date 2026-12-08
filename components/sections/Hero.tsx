import Image from "next/image";
import { siteConfig } from "@/data/site";

function ProfileImage() {
  return (
    <div className="mx-auto flex w-full max-w-[300px] items-end justify-center">
      <Image
        src="/images/memoji.png"
        alt="Wayne Garcia's Memoji portrait"
        width={283}
        height={354}
        priority
        sizes="(max-width: 640px) 283px, 300px"
        className="h-auto max-h-[min(55vh,400px)] w-full object-contain"
      />
    </div>
  );
}

export default function Hero() {
  return (
    <section
      id="hero"
      aria-labelledby="hero-heading"
      className="story-panel px-5 pb-12 pt-28 sm:px-8 lg:px-16 lg:py-10"
    >
      <div className="mx-auto grid min-h-[calc(100dvh-8rem)] max-w-[1440px] items-center gap-12 lg:grid-cols-[1.02fr_0.98fr] lg:gap-20">
        <div className="max-w-2xl">
          <h1
            id="hero-heading"
            className="animate-hero-fade-up max-w-[11ch] font-display text-[clamp(3.3rem,6.4vw,6.3rem)] font-semibold leading-[0.92] tracking-[-0.065em] text-text-primary"
          >
            Wayne{" "}
            <span className="mt-2 block">Garcia</span>
          </h1>

          <p className="animate-hero-bio-up mt-7 max-w-xl text-base leading-7 text-text-secondary sm:text-lg">
            {siteConfig.bio}
          </p>
        </div>

        <div className="animate-hero-scale-in mx-auto w-full max-w-[620px]">
          <ProfileImage />
        </div>
      </div>
    </section>
  );
}
