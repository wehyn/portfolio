import { siteConfig } from "@/data/site";
import Footer from "@/components/layout/Footer";
import CopyEmailButton from "@/components/ui/CopyEmailButton";
import { ArrowUpRightIcon, GithubIcon, LinkedinIcon } from "@/components/ui/Icons";

export default function Contact() {
  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      data-reveal="fade"
      className="story-panel glow-contact relative isolate px-5 pb-8 pt-16 sm:px-8 lg:px-16 lg:py-10"
    >
      <div className="mx-auto flex min-h-[calc(100dvh-8rem)] max-w-[1440px] flex-col">
        <div className="my-auto grid items-end gap-10 lg:grid-cols-[0.62fr_0.38fr] lg:gap-20">
          <div data-parallax>
            <h2
              id="contact-heading"
              className="max-w-[10ch] font-display text-[clamp(3.5rem,7.5vw,7.5rem)] font-semibold leading-[0.88] tracking-[-0.07em] text-text-primary"
            >
              Have a problem worth solving?
            </h2>
          </div>

          <div className="surface-card rounded-[1.75rem] p-5 sm:p-7">
            <a
              href={`mailto:${siteConfig.email}`}
              className="block break-all text-lg font-semibold tracking-[-0.02em] text-text-primary transition-colors hover:text-accent sm:text-xl"
            >
              {siteConfig.email}
            </a>

            <div className="mt-6 flex flex-wrap gap-2">
              <a
                href={`mailto:${siteConfig.email}`}
                data-fill
                data-press
                data-magnetic
                className="btn-fill inline-flex items-center gap-2 rounded-full bg-text-primary px-4 py-2.5 text-xs font-semibold text-surface"
              >
                Email Wayne <ArrowUpRightIcon />
              </a>
              <CopyEmailButton email={siteConfig.email} />
            </div>

            <div className="mt-6 flex flex-wrap gap-2 border-t border-border pt-5">
              <a
                href={siteConfig.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                data-magnetic
                data-press
                className="btn-quiet inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-2 text-xs font-semibold text-text-secondary"
              >
                <LinkedinIcon data-icon="grow" /> LinkedIn
              </a>
              <a
                href={siteConfig.github}
                target="_blank"
                rel="noopener noreferrer"
                data-magnetic
                data-press
                className="btn-quiet inline-flex items-center gap-2 rounded-full border border-border bg-background px-3.5 py-2 text-xs font-semibold text-text-secondary"
              >
                <GithubIcon data-icon="grow" /> GitHub
              </a>
            </div>
          </div>
        </div>

        <Footer />
      </div>
    </section>
  );
}
