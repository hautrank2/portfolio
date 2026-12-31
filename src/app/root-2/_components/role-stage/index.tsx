"use client";

import Image from "next/image";
import Link from "next/link";

import { useRoleStage } from "./hook";
import styles from "./role-stage.module.css";
import type { RoleStageProps } from "./type";

export const RoleStage = (props: RoleStageProps) => {
  const { active, setActive, enter } = useRoleStage(props);

  return (
    <section id="work" className={styles.section} aria-labelledby="work-title">
      <h2 id="work-title" className="sr-only">What I do, and the projects behind it</h2>
      <div className={styles.stage} data-active={active}>
        {props.roles.map((role) => {
          const open = role.id === active;
          return (
            <div
              key={role.id}
              className={styles.panel}
              data-role={role.id}
              data-open={open}
              onPointerEnter={(event) => enter(event, role.id)}
            >
              <h3 className={styles.heading}>
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`role-${role.id}`}
                  onClick={() => setActive(role.id)}
                  onFocus={(event) => {
                    if (event.currentTarget.matches(":focus-visible")) setActive(role.id);
                  }}
                >
                  <span className={styles.word}>{role.word}</span>
                  <span className={styles.title}>{role.title}</span>
                </button>
              </h3>
              <div id={`role-${role.id}`} className={styles.body} inert={!open}>
                <div className={styles.inner}>
                  <p className={styles.statement}>{role.statement}</p>
                  <ul className={styles.projects}>
                    {role.projects.map((project) => (
                      <li key={project.id}>
                        <Link
                          href={project.href}
                          className={styles.project}
                          {...(project.href.startsWith("http") && { target: "_blank", rel: "noopener noreferrer" })}
                        >
                          <span className={styles.thumb}>
                            {project.image ? (
                              <Image src={project.image.src} alt="" fill sizes="(max-width: 1023px) 90vw, 24vw" />
                            ) : (
                              <span className={styles.stack}>
                                {project.stack.slice(0, 4).map((name) => <span key={name}>{name}</span>)}
                              </span>
                            )}
                          </span>
                          <span className={styles.name}>{project.name}</span>
                          <span className={styles.note}>{project.note}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
