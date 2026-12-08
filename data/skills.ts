import type { SkillCategory } from "@/lib/types";

export const skills: SkillCategory[] = [
  {
    category: "Frontend",
    items: [
      { name: "React" },
      { name: "React Native" },
      { name: "Next.js" },
      { name: "TypeScript" },
      { name: "Tailwind CSS" },
      { name: "Framer Motion" },
      { name: "HTML / CSS" },
    ],
  },
  {
    category: "Backend",
    items: [
      { name: "Node.js" },
      { name: "Express" },
      { name: "PostgreSQL" },
      { name: "MongoDB" },
      { name: "Redis" },
    ],
  },
  {
    category: "AI / LLMs",
    items: [
      { name: "Generative AI" },
      { name: "LLM Integration" },
      { name: "RAG" },
      { name: "AI Agents" },
    ],
  },
  {
    category: "Tools & Infra",
    items: [
      { name: "Git" },
      { name: "Docker" },
      { name: "Vercel" },
      { name: "GitHub Actions" },
      { name: "Linux" },
      { name: "Figma" },
      { name: "Kotlin" },
      { name: "Swift" },
      { name: "REST API" },
      { name: "Postman" },
    ],
  },
];
