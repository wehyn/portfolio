import Image from "next/image";

interface BrowserFrameProps {
  src: string;
  alt: string;
  label: string;
  images?: string[];
  accent?: string;
  priority?: boolean;
}

export default function BrowserFrame({
  src,
  alt,
  label,
  images,
  accent,
  priority = false,
}: BrowserFrameProps) {
  return (
    <div className="surface-card overflow-hidden rounded-[1.5rem] p-2.5 sm:p-3">
      <div className="flex items-center gap-3 border-b border-border px-2 pb-2.5 pt-1 sm:px-2.5">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          <span className="window-dot window-dot--accent" />
          <span className="window-dot" />
          <span className="window-dot" />
        </div>
        <span className="min-w-0 flex-1 truncate font-mono text-[9px] uppercase tracking-[0.14em] text-text-muted">
          {label}
        </span>
        <span className="rounded-full bg-background px-2 py-1 font-mono text-[8px] uppercase tracking-[0.12em] text-text-muted">
          Preview
        </span>
      </div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-[1rem] bg-surface-elevated">
        {images?.length ? (
          <div
            className="flex h-full items-center justify-center gap-4 p-5"
            style={{ background: `linear-gradient(135deg, ${accent}33, ${accent}0d 60%, transparent)` }}
          >
            {images.map((image, i) => (
              <Image
                key={image}
                src={image}
                alt={`${alt} ${i + 1}`}
                width={351}
                height={614}
                sizes="(max-width: 1024px) 40vw, 22vw"
                quality={82}
                priority={priority}
                className="h-full max-h-full w-auto rounded-xl object-contain shadow-[0_18px_40px_rgb(23_23_23/0.25)]"
              />
            ))}
          </div>
        ) : src ? (
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(max-width: 1024px) 92vw, 52vw"
            quality={80}
            priority={priority}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.01]"
          />
        ) : (
          <div className="flex h-full items-center justify-center font-mono text-[10px] uppercase tracking-[0.14em] text-text-muted">
            Preview coming soon
          </div>
        )}
      </div>
    </div>
  );
}
