import styles from "./motion-study.module.css";

// An articulated SVG stand-in: the scroll controller can later drive a 3D rig.
export const Figure = () => (
  <svg className={styles.figure} viewBox="0 0 500 740" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="study-shirt" x1="140" y1="290" x2="385" y2="490" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--figure-shirt-light)" /><stop offset="1" stopColor="var(--figure-shirt)" />
      </linearGradient>
      <linearGradient id="study-skin" x1="195" y1="110" x2="296" y2="250" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--figure-skin-light)" /><stop offset="1" stopColor="var(--figure-skin)" />
      </linearGradient>
      <linearGradient id="study-screen" x1="165" y1="375" x2="350" y2="510" gradientUnits="userSpaceOnUse">
        <stop stopColor="var(--figure-screen)" /><stop offset="1" stopColor="var(--figure-dark)" />
      </linearGradient>
    </defs>
    <ellipse cx="250" cy="715" rx="137" ry="17" fill="var(--foreground)" opacity=".08" />
    <path d="M166 497H334L343 714H267L249 563L232 714H157Z" fill="var(--figure-dark)" />
    <path d="M250 554L248 688M178 536L170 691M319 537L329 692" stroke="var(--figure-stroke)" strokeWidth="2" />
    <path d="M175 270Q250 242 325 270Q343 333 344 490Q251 530 154 491Q155 332 175 270Z" fill="url(#study-shirt)" stroke="var(--figure-stroke)" strokeWidth="1.5" />
    <path d="M227 226V265Q250 290 275 265V223" fill="url(#study-skin)" />
    <path d="M222 263Q250 289 279 263M215 271Q250 304 286 271M173 468Q242 492 324 468M188 430L205 460M310 341L302 397" stroke="var(--figure-stroke)" strokeWidth="2" strokeLinecap="round" />
    <path d="M185 319L202 319M185 325H217" stroke="var(--figure-dark)" strokeWidth="3" opacity=".4" />
    <g className={styles.head}>
      <ellipse cx="191" cy="178" rx="12" ry="21" fill="var(--figure-skin)" />
      <ellipse cx="310" cy="178" rx="12" ry="21" fill="var(--figure-skin)" />
      <path d="M194 142Q195 91 251 92Q307 92 309 144L301 209Q283 243 251 247Q217 242 200 209Z" fill="url(#study-skin)" />
      <path d="M191 166Q169 117 204 96Q193 77 223 79Q251 51 282 79Q327 77 320 125L307 166L299 129Q267 142 233 119Q218 143 199 143Z" fill="var(--figure-dark)" />
      <path d="M205 107Q248 79 290 101M218 94Q253 68 278 89" stroke="var(--figure-stroke)" strokeWidth="3" strokeLinecap="round" />
      <path d="M205 158Q223 151 238 157M265 157Q283 150 298 159" stroke="var(--figure-dark)" strokeWidth="4" strokeLinecap="round" />
      <rect x="200" y="165" width="43" height="29" rx="11" stroke="var(--figure-dark)" strokeWidth="4" />
      <rect x="260" y="165" width="43" height="29" rx="11" stroke="var(--figure-dark)" strokeWidth="4" />
      <path d="M243 174Q251 168 260 174M191 169L200 173M303 173L312 169" stroke="var(--figure-dark)" strokeWidth="3" />
      <path d="M210 171L222 171M270 171H282" stroke="var(--figure-shirt-light)" strokeWidth="2" opacity=".65" />
      <ellipse cx="224" cy="179" rx="3" ry="4" fill="var(--figure-dark)" /><ellipse cx="279" cy="179" rx="3" ry="4" fill="var(--figure-dark)" />
      <path d="M251 177L246 199L254 201M237 216Q251 225 268 214" stroke="var(--figure-dark)" strokeWidth="2.5" strokeLinecap="round" />
    </g>
    <g transform="translate(164 289)">
      <g className={styles.leftArm}>
        <path d="M0 0Q-21 44 -8 110" stroke="var(--figure-shirt)" strokeWidth="49" strokeLinecap="round" />
        <path d="M-12 13Q-24 58 -13 94" stroke="var(--figure-stroke)" strokeWidth="1.5" />
        <g transform="translate(-8 110)">
          <g className={styles.leftElbow}>
            <path d="M0 0L0 98" stroke="var(--figure-shirt-light)" strokeWidth="43" strokeLinecap="round" />
            <path d="M-20 83H20" stroke="var(--figure-stroke)" strokeWidth="2" />
            <rect x="-15" y="97" width="30" height="47" rx="13" fill="url(#study-skin)" />
            <path d="M-7 126V137M0 126V141M7 126V138" stroke="var(--figure-skin)" strokeWidth="1.5" />
          </g>
        </g>
      </g>
    </g>
    <g transform="translate(336 289)">
      <g className={styles.rightArm}>
        <path d="M0 0Q21 44 8 110" stroke="var(--figure-shirt-light)" strokeWidth="49" strokeLinecap="round" />
        <path d="M14 15Q25 56 16 94" stroke="var(--figure-stroke)" strokeWidth="1.5" />
        <g transform="translate(8 110)">
          <g className={styles.rightElbow}>
            <path d="M0 0L0 98" stroke="var(--figure-shirt-light)" strokeWidth="43" strokeLinecap="round" />
            <path d="M-20 83H20" stroke="var(--figure-stroke)" strokeWidth="2" />
            <rect x="-15" y="97" width="30" height="47" rx="13" fill="url(#study-skin)" />
            <path d="M-7 126V137M0 126V141M7 126V138" stroke="var(--figure-skin)" strokeWidth="1.5" />
            <rect x="-21" y="90" width="42" height="12" rx="4" fill="var(--figure-dark)" />
            <circle cy="96" r="11" fill="var(--figure-shirt-light)" stroke="var(--figure-dark)" strokeWidth="3" />
          </g>
        </g>
      </g>
    </g>
    <g className={styles.laptop}>
      <path d="M129 416Q128 405 139 405H354Q364 405 365 416L379 532H145Z" fill="url(#study-screen)" stroke="var(--figure-stroke)" strokeWidth="2" />
      <path d="M132 532H392L378 546H148Z" fill="var(--figure-dark)" stroke="var(--figure-stroke)" strokeWidth="2" />
      <path d="M235 456L220 468L237 480M265 456L280 468L263 480M255 451L246 484" stroke="var(--primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  </svg>
);
