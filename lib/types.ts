export interface Project {
  id: string;
  title: string;
  description: string;
  tags: string[];
  image?: string;
  images?: string[];
  accentColor?: string;
  githubUrl?: string;
  liveUrl?: string;
  liveUrlLabel?: string;
  firefoxUrl?: string;
  websiteUrl?: string;
  featured?: boolean;
  year?: number;
  status?: "live" | "wip" | "archived";
  chromeStoreId?: string;
  award?: string;
  /** Short category shown under the title in the Work index, e.g. "Web platform". */
  kind: string;
  /** Optional short note shown after the kind in the Work index, e.g. "Hackathon champion". */
  highlight?: string;
  /** Label in the browser-frame header. */
  previewLabel: string;
}

export interface SkillCategory {
  category: string;
  items: { name: string; icon?: string }[];
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  issued: string;
  expires?: string;
  credentialUrl: string;
  skills?: string[];
}

export interface SiteConfig {
  name: string;
  displayName: string;
  title: string;
  subtitles: string[];
  bio: string;
  email: string;
  github: string;
  linkedin: string;
}
