"use client";

import { Code2, Mail, Sparkles } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { Button } from "~/components/ui/button";
import { projectData } from "~/data/projects";
import { profileData, socialData } from "~/data/site";

import { chapters } from "./chapters";
import { Figure } from "./figure";
import { useMotionStudy } from "./hook";
import styles from "./motion-study.module.css";

export const MotionStudy = () => {
  const { rootRef, active } = useMotionStudy();

  return (
    <div ref={rootRef} className={styles.root} data-scene={chapters[active].id}>
      <a className={styles.skip} href="#about">Skip introduction</a>
      <div className={styles.stage} aria-hidden="true">
        <div className={styles.light} />
        <div className={styles.grid} />
        <div className={styles.orbit}><i /><i /><i /></div>
        <p className={styles.backdropType}>STAY CURIOUS.</p>
        <div className={styles.figureAnchor}>
          <div className={styles.figureFloat}><Figure /></div>
          <span className={`${styles.floatingTag} ${styles.tagOne}`}><Code2 size={16} /> build with care</span>
          <span className={`${styles.floatingTag} ${styles.tagTwo}`}><Sparkles size={15} /> a human behind the pixels</span>
        </div>
        <div className={styles.portraitAnchor}>
          <div className={styles.portraitFloat}>
            <Image
              className={styles.portrait}
              src="/img/root-test/hau-hero-v4.png"
              alt=""
              width={1024}
              height={1536}
              sizes="(max-width: 600px) 66vw, (max-width: 1884px) 43vw, 810px"
              priority
            />
          </div>
        </div>
        <div className={styles.grain} />
      </div>

      <div className={styles.story}>
        <section id="hello" data-chapter className={`${styles.chapter} ${styles.hero}`}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>2D motion study / Hello, world. I’m</p>
            <h1>Hau<br /><em>Tran.</em></h1>
            <p className={styles.heroDescription}>A web developer with a curious mind<br />and a soft spot for good interfaces.</p>
            <div className={styles.location}><span />Ho Chi Minh City, Vietnam</div>
          </div>
          <a className={styles.scrollCue} href="#about"><span className={styles.mouse} />Scroll. There’s a story here.</a>
          <p className={styles.heroAside}>Thoughtful design.<br />Useful code.<br /><span>A little personality.</span></p>
        </section>

        <section id="about" data-chapter className={`${styles.chapter} ${styles.alignRight}`}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>The person behind the screen</p>
            <h2>Good websites<br />should feel<br /><em>human.</em></h2>
            <p>I’m Hậu, a frontend developer at VNTT. I work where UI/UX meets code — turning an idea into something people can actually use.</p>
            <p className={styles.muted}>I studied software engineering at HCMUTE. These days, I’m still learning, making, and asking “what if?”</p>
            <Link className={styles.textLink} href="/about">A little more about me</Link>
          </div>
        </section>

        <section id="toolbox" data-chapter className={styles.chapter}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>The tools, the thinking</p>
            <h2>From a spark<br />to a working<br /><em>thing.</em></h2>
            <p>Design the flow. Build the interface. Keep the details that make it feel right.</p>
            <div className={styles.skillList}>
              <div><span>Interfaces</span><strong>React · Next.js · Angular</strong></div>
              <div><span>Behind the scenes</span><strong>TypeScript · NestJS</strong></div>
              <div><span>The finishing touches</span><strong>UI/UX · Interaction · Motion</strong></div>
            </div>
          </div>
        </section>

        <section id="work" data-chapter className={`${styles.chapter} ${styles.alignRight} ${styles.work}`}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>A few things I’ve made</p>
            <h2>Less talking.<br /><em>More making.</em></h2>
            <div className={styles.projects}>
              {projectData.filter((project) => project.slug !== "portfolio").slice().reverse().map((project) => (
                <a key={project.slug} href={project.links.find((link) => link.kind === "website")?.url ?? project.links[0]?.url} target="_blank" rel="noreferrer" className={styles.project}>
                  <div><span>{project.technologies.map((technology) => technology.title).join(" / ")}</span><h3>{project.title}</h3><p>{project.desc}</p></div>
                  <Code2 size={22} aria-hidden="true" />
                </a>
              ))}
            </div>
            <Link className={styles.textLink} href="/showcase">Explore the showcase</Link>
          </div>
        </section>

        <section id="contact" data-chapter className={`${styles.chapter} ${styles.contact}`}>
          <div className={styles.copy}>
            <p className={styles.eyebrow}>Every good thing starts somewhere</p>
            <h2>Got a spark?<br /><em>Let’s make<br />it happen.</em></h2>
            <Button asChild className={styles.contactButton} size="lg"><a href={`mailto:${profileData.email}`}><Mail size={18} />Say hello</a></Button>
            <div className={styles.socials}>
              {socialData.filter((social) => social.title !== "Email").map((social) => <a key={social.title} href={social.href} target="_blank" rel="noreferrer">{social.title}</a>)}
            </div>
          </div>
          <footer className={styles.footer}><span>Made of curiosity & a few lines of code.</span><a href="#hello">Back to the beginning</a></footer>
        </section>
      </div>

      <nav className={styles.chapterNav} aria-label="Portfolio chapters">
        <div className={styles.progress} />
        {chapters.map((chapter, index) => <a key={chapter.id} href={`#${chapter.id}`} aria-current={active === index ? "location" : undefined}><span className={styles.navDot} /><span>{chapter.label}</span></a>)}
      </nav>
    </div>
  );
};
