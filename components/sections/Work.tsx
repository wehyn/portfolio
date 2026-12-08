import { projects } from "@/data/projects";
import WorkIndex from "@/components/work/WorkIndex";

export default function Work() {
  return <WorkIndex projects={projects} />;
}
