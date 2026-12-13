import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { FiArrowUpRight, FiChevronLeft, FiMail, FiX } from "react-icons/fi";
import ProjectLinks from "@/components/work/ProjectLinks";
import { siteConfig as me } from "@/data/site";
import { skills } from "@/data/skills";
import { certifications } from "@/data/certifications";
import type { Project } from "@/lib/types";
import styles from "./room.module.css";

const headings = {
  skills: "Toolkit",
  cert: "Certifications",
  about: me.name,
  mail: "Get in touch",
};
export type Panel = keyof typeof headings | "work";

type Props = {
  panel: Panel;
  project: Project;
  change: (next: Panel | null) => void;
  back: () => void;
  backLabel: string;
  copy: () => void;
  copyLabel: string;
};

export default function Details({
  panel,
  project,
  change,
  back,
  backLabel,
  copy,
  copyLabel,
}: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0;
    close.current?.focus({ preventScroll: true });
  }, [panel]);
  return (
    <dialog
      ref={dialog}
      className={styles.details}
      aria-labelledby="room-heading"
      onCancel={(event) => {
        event.preventDefault();
        change(null);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) change(null);
      }}
    >
      <article>
        <div className={styles.group}>
          <button className={styles.back} onClick={back}>
            <FiChevronLeft />
            {backLabel}
          </button>
          <button
            ref={close}
            className={styles.round}
            onClick={() => change(null)}
            aria-label="Close details"
          >
            <FiX />
          </button>
        </div>
        <span className={styles.badge}>
          {panel === "work"
            ? [project.kind, project.year].filter(Boolean).join(" / ")
            : me.name + " · After Hours"}
        </span>
        <h2 id="room-heading">
          {panel === "work" ? project.title : headings[panel]}
        </h2>
        {panel === "work" && (
          <>
            <p>{project.description}</p>
            <h3>{project.tags.join(" · ")}</h3>
            {project.award && <p>{project.award}</p>}
            <div className="mt-4">
              <ProjectLinks project={project} />
            </div>
          </>
        )}
        {panel === "cert" &&
          certifications.map((cert) => (
            <details key={cert.id}>
              <summary>{cert.name}</summary>
              <p>
                {cert.issuer} · {cert.issued}
              </p>
              <a href={cert.credentialUrl} target="_blank" rel="noreferrer">
                View credential <FiArrowUpRight />
              </a>
            </details>
          ))}
        {panel === "skills" &&
          skills.map((category) => (
            <section key={category.category}>
              <h3>{category.category}</h3>
              <p>{category.items.map((i) => i.name).join(" · ")}</p>
            </section>
          ))}
        {(panel === "skills" || panel === "cert") && (
          <div className={styles.links}>
            <button
              className={styles.key}
              onClick={() => change(panel === "skills" ? "cert" : "skills")}
            >
              {panel === "skills" ? "View credentials" : "See skills"}
            </button>
          </div>
        )}
        {panel === "about" && (
          <>
            <Image
              className={styles.portrait}
              src="/images/memoji.png"
              alt=""
              width={72}
              height={90}
            />
            <p>{me.bio}</p>
            <div className={styles.links}>
              <a
                className={styles.key}
                href={me.github}
                target="_blank"
                rel="noreferrer"
              >
                GitHub <FiArrowUpRight />
              </a>
              <a href={me.linkedin} target="_blank" rel="noreferrer">
                LinkedIn <FiArrowUpRight />
              </a>
            </div>
          </>
        )}
        {panel === "mail" && (
          <>
            <p className="select-all">{me.email}</p>
            <div className={styles.links}>
              <a className={styles.key} href={"mailto:" + me.email}>
                Write an email <FiMail />
              </a>
              <button onClick={copy}>{copyLabel}</button>
              <a href={me.linkedin} target="_blank" rel="noreferrer">
                LinkedIn <FiArrowUpRight />
              </a>
              <a href={me.github} target="_blank" rel="noreferrer">
                GitHub <FiArrowUpRight />
              </a>
            </div>
          </>
        )}
      </article>
    </dialog>
  );
}
