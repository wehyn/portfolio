import type { Project } from "@/lib/types";
import { ArrowUpRightIcon, GithubIcon } from "@/components/ui/Icons";

function ExternalLink({ href, children }: { href: string; children: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-magnetic
      className="inline-flex items-center gap-2 rounded-full bg-text-primary px-4 py-2.5 text-xs font-semibold text-surface transition-colors hover:bg-accent hover:text-text-primary"
    >
      {children}
      <ArrowUpRightIcon />
    </a>
  );
}

export default function ProjectLinks({ project }: { project: Project }) {
  return (
    <div className="flex flex-wrap gap-2">
      {project.liveUrl && (
        <ExternalLink href={project.liveUrl}>{project.liveUrlLabel ?? "Live project"}</ExternalLink>
      )}
      {project.firefoxUrl && <ExternalLink href={project.firefoxUrl}>Firefox</ExternalLink>}
      {project.websiteUrl && <ExternalLink href={project.websiteUrl}>Website</ExternalLink>}
      {project.githubUrl && (
        <a
          href={project.githubUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-magnetic
          className="inline-flex items-center gap-2 rounded-full border border-border-bright bg-surface px-4 py-2.5 text-xs font-semibold text-text-primary transition-colors hover:border-accent hover:text-accent"
        >
          <GithubIcon /> Source
        </a>
      )}
    </div>
  );
}
