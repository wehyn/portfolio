import type { Metadata } from "next";
import { siteConfig } from "@/data/site";
import Room from "./Room";

export const metadata: Metadata = {
  title: `After Hours · ${siteConfig.name}`,
  description: `Explore ${siteConfig.displayName}’s projects, skills and certifications in an interactive 3D studio.`,
};

export default function RoomPage() {
  return <Room />;
}
