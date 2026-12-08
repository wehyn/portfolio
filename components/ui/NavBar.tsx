import StoryAnchor from "@/components/ui/StoryAnchor";

export default function NavBar() {
  return (
    <header className="animate-nav-enter fixed inset-x-0 top-0 z-40 flex justify-center px-4 pt-4 sm:px-6">
      <StoryAnchor
        href="#contact"
        className="rounded-full bg-text-primary px-4 py-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-surface transition-colors hover:bg-accent hover:text-text-primary"
      >
        Let&apos;s talk
      </StoryAnchor>
    </header>
  );
}
