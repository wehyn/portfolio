import Image from "next/image";
import type { Ref } from "react";
import { cn } from "@/lib/utils";

interface FrameShotProps {
  src?: string;
  alt: string;
  images?: string[];
  accent?: string;
  priority?: boolean;
  sizes?: string;
  /** Tighter spacing for thumbnail-sized frames. */
  compact?: boolean;
}

/** The screenshot area of a BrowserFrame: one cover image, or several phone-sized shots on an accent wash. */
export function FrameShot({
  src,
  alt,
  images,
  accent,
  priority = false,
  sizes = "(max-width: 1024px) 92vw, 52vw",
  compact = false,
}: FrameShotProps) {
  if (images?.length) {
    return (
      <div
        className={cn("flex h-full items-center justify-center", compact ? "gap-1 p-1" : "gap-4 p-5")}
        style={{ background: `linear-gradient(135deg, ${accent}33, ${accent}0d 60%, transparent)` }}
      >
        {images.map((image, i) => (
          <Image
            key={image}
            src={image}
            alt={`${alt} ${i + 1}`}
            width={351}
            height={614}
            sizes={compact ? "48px" : "(max-width: 1024px) 40vw, 22vw"}
            quality={82}
            priority={priority}
            className={cn(
              "h-full max-h-full w-auto object-contain",
              compact ? "rounded-[3px]" : "rounded-xl shadow-[0_18px_40px_rgb(23_23_23/0.25)]"
            )}
          />
        ))}
      </div>
    );
  }

  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes={sizes}
        quality={80}
        priority={priority}
        className="object-cover"
      />
    );
  }

  return (
    <div className="flex h-full items-center justify-center font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
      Preview coming soon
    </div>
  );
}

interface BrowserFrameProps extends FrameShotProps {
  label: string;
  className?: string;
}

export function FrameHeader({ label, labelRef }: { label: string; labelRef?: Ref<HTMLSpanElement> }) {
  return (
    <div className="flex items-center gap-3 border-b border-border px-2 pb-2.5 pt-1 sm:px-2.5">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        <span className="window-dot window-dot--accent" />
        <span className="window-dot" />
        <span className="window-dot" />
      </div>
      <span ref={labelRef} className="min-w-0 flex-1 truncate font-mono text-[11px] uppercase tracking-[0.14em] text-text-muted">
        {label}
      </span>
    </div>
  );
}

export default function BrowserFrame({ label, className, ...shot }: BrowserFrameProps) {
  return (
    <div className={cn("surface-card overflow-hidden rounded-[1.5rem] p-2.5 sm:p-3", className)}>
      <FrameHeader label={label} />
      <div className="relative aspect-[16/10] overflow-hidden rounded-[1rem] bg-surface-elevated">
        <FrameShot {...shot} />
      </div>
    </div>
  );
}
