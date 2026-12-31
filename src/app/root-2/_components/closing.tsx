import Link from "next/link";

import { cvData } from "~/data/cv";
import { profileData } from "~/data/site";

import styles from "./closing.module.css";
import { contactData } from "./record";
import { rootNavData } from "./root-nav";
import { SmartLink } from "./smart-link";

export const Closing = () => (
  <footer className={styles.closing}>
    <h2 className={styles.hello}>
      <a href={`mailto:${profileData.email}`}>Say hello</a>
    </h2>
    <div className={styles.row}>
      <p className={styles.ask}>
        I’m looking for a team that builds AI agents and wants to ship them as real products.
      </p>
      <ul className={styles.contacts}>
        {contactData.map((item) => <li key={item.href}><SmartLink href={item.href}>{item.value}</SmartLink></li>)}
      </ul>
    </div>
    <div className={styles.end}>
      <p>{cvData.name}, born {cvData.birthday}, {cvData.location}</p>
      <nav aria-label="Footer">
        {rootNavData.map((item) => <Link key={item.href} href={item.href}>{item.title}</Link>)}
      </nav>
    </div>
  </footer>
);
