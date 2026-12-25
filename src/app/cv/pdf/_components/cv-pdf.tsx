import {
  Document,
  Font,
  Image,
  Link,
  Page,
  Circle,
  Line,
  Path,
  Rect,
  StyleSheet,
  Svg,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import sharp from "sharp";
import type { CvModel } from "~/types";
import { isInternalUrl } from "~/utils/cv";

/*
 * The downloadable CV. react-pdf cannot read our Tailwind classes, so this is a
 * second rendering of the same `CvModel` that mirrors `cv-document.tsx`. Keep the
 * two in step: same sections, same order.
 */

const FONT_DIR = path.join(process.cwd(), "src", "assets", "fonts");

// Be Vietnam Pro rather than the built-in Helvetica, which has no Vietnamese
// diacritics — a name typed with dấu would come out as boxes.
Font.register({
  family: "BeVietnamPro",
  fonts: [
    { src: path.join(FONT_DIR, "BeVietnamPro-Regular.ttf"), fontWeight: 400 },
    { src: path.join(FONT_DIR, "BeVietnamPro-Medium.ttf"), fontWeight: 500 },
    { src: path.join(FONT_DIR, "BeVietnamPro-SemiBold.ttf"), fontWeight: 600 },
    { src: path.join(FONT_DIR, "BeVietnamPro-Bold.ttf"), fontWeight: 700 },
  ],
});
// Long URLs should wrap at the page edge, not be hyphenated like prose.
Font.registerHyphenationCallback((word) => [word]);

/**
 * sRGB equivalents of the site's light-theme tokens in `globals.css` — PDF has
 * no oklch. `primary` is `--primary` (oklch(0.61 0.11 222)); ink and muted
 * tones match `--foreground` / `--muted-foreground` on crisp white paper.
 */
const color = {
  primary: "#1391b3",
  primaryDark: "#0e7390",
  primarySoft: "#edf7fa",
  primaryLine: "#b7dde8",
  foreground: "#0e1f2c",
  body: "#253646",
  muted: "#516270",
  border: "#d8e0e6",
  ruleSoft: "#e6edf1",
  avatarBg: "#eef4f7",
};

// The photo is drawn larger than its frame; see `styles.avatar`.
const AVATAR_SIZE = { width: 122, height: 183 };
// Pixels per PDF point: 4 is 288 dpi, sharp in print.
const AVATAR_DENSITY = 4;

const styles = StyleSheet.create({
  page: {
    fontFamily: "BeVietnamPro",
    fontSize: 8.5,
    color: color.foreground,
    paddingTop: 26,
    paddingHorizontal: 36,
    // Room for the fixed footer.
    paddingBottom: 34,
  },
  topAccent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 3.5,
    backgroundColor: color.primary,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingBottom: 12,
    marginBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.border,
  },
  avatarFrame: {
    position: "relative",
    width: 82,
    height: 82,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.avatarBg,
    overflow: "hidden",
  },
  // Zoomed and anchored near the top so the 2:3 half-body cutout frames head and shoulders.
  avatar: {
    position: "absolute",
    ...AVATAR_SIZE,
    left: -21,
    top: -5,
    objectFit: "cover",
  },
  name: { fontSize: 22, fontWeight: 700, lineHeight: "25pt", color: color.foreground },
  title: {
    fontSize: 10.2,
    fontWeight: 600,
    color: color.primaryDark,
    marginTop: 1.5,
    lineHeight: "13.5pt",
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 12,
    rowGap: 3,
    marginTop: 6.5,
    color: color.muted,
    fontSize: 8.1,
  },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { lineHeight: "11pt" },
  metaLink: { color: color.muted, textDecoration: "none", lineHeight: "11pt" },
  accentLink: {
    color: color.primaryDark,
    fontWeight: 500,
    textDecoration: "none",
    lineHeight: "11.5pt",
  },
  section: { marginBottom: 14 },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6.5,
  },
  // No `letterSpacing`: PDF stores it as gaps between glyphs, so copied text
  // and ATS parsers read the heading as "P R O J E C T S".
  sectionTitle: {
    fontSize: 8.2,
    fontWeight: 700,
    textTransform: "uppercase",
    color: color.primaryDark,
    marginRight: 2,
  },
  sectionBar: { width: 16, height: 1.5, backgroundColor: color.primary },
  sectionLine: { flex: 1, height: 0.75, backgroundColor: color.primaryLine },
  // Line height is always absolute ("12.4pt") and set per text style. In
  // react-pdf 4.9 a unitless multiplier comes out ~1.8x too tall, and one
  // inherited from `page` also hides the `render` page-number Text entirely.
  paragraph: { color: color.body, marginBottom: 4, lineHeight: "12.4pt" },
  item: { marginBottom: 8 },
  projectItem: {
    marginBottom: 8,
    paddingBottom: 7,
    borderBottomWidth: 0.6,
    borderBottomColor: color.ruleSoft,
  },
  projectItemLast: {
    marginBottom: 0,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  certItem: { marginBottom: 6 },
  itemHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 8,
  },
  itemName: {
    fontSize: 9.2,
    fontWeight: 600,
    flexShrink: 1,
    color: color.foreground,
    lineHeight: "12.8pt",
  },
  itemDate: {
    fontSize: 7.7,
    fontWeight: 500,
    color: color.muted,
    lineHeight: "11.5pt",
  },
  role: {
    fontSize: 8.6,
    fontWeight: 600,
    color: color.primaryDark,
    lineHeight: "12.2pt",
    marginTop: 0.5,
  },
  note: { fontSize: 7.8, color: color.muted, lineHeight: "11.5pt", marginTop: 0.5 },
  metaBlock: { marginTop: 1, marginBottom: 1.5 },
  line: { fontSize: 8.1, lineHeight: "11.6pt", color: color.body },
  label: { fontWeight: 600, color: color.foreground },
  bulletRow: { flexDirection: "row", marginTop: 2.1, color: color.body },
  bulletDot: {
    width: 8.5,
    fontSize: 8.8,
    color: color.primary,
    lineHeight: "11.8pt",
  },
  bulletText: { flex: 1, fontSize: 8.2, lineHeight: "11.8pt" },
  skillRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 4,
  },
  skillLabel: {
    width: 80,
    fontSize: 8.1,
    fontWeight: 500,
    color: color.foreground,
    paddingTop: 2,
    lineHeight: "11pt",
  },
  chips: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 3 },
  chip: {
    fontSize: 7.4,
    fontWeight: 500,
    color: color.body,
    paddingVertical: 1.6,
    paddingHorizontal: 5,
    borderRadius: 3.5,
    borderWidth: 0.65,
    borderColor: color.primaryLine,
    backgroundColor: color.primarySoft,
    lineHeight: "9.8pt",
  },
  footer: {
    position: "absolute",
    bottom: 15,
    fontSize: 7.5,
    color: color.muted,
  },
});

const hasText = (value: string) => value.trim().length > 0;

const trimmed = (items: string[]) =>
  items.map((item) => item.trim()).filter(Boolean);

const displayUrl = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/**
 * A PDF is opened from disk, so a site path like `/demo/k8s-aws` has nothing to
 * resolve against — it is hung on the CV's own "Portfolio" link. Without that
 * link the path is dropped rather than printed as a dead one.
 */
const absoluteUrl = (url: string, origin: string | undefined) => {
  const value = url.trim();
  if (!value) return null;
  if (!isInternalUrl(value)) return value;
  return origin ? `${origin.replace(/\/$/, "")}${value}` : null;
};

/**
 * A path under `public/` is read from disk — the PDF is rendered on the server
 * at build time, where there is no origin to fetch `/img/avt.jpg` from. Full
 * URLs are left for react-pdf to download. A missing file drops the photo
 * rather than failing the whole document.
 *
 * react-pdf embeds the original as is, and a multi-megabyte PNG pushes the CV
 * past the 2 MB limit of many job-application forms. `compact` scales the photo
 * to its printed size first. JPEG has no alpha, so cutouts get the frame's
 * colour.
 */
const loadAvatar = async (avatar: string, compact: boolean) => {
  if (!hasText(avatar)) return null;
  if (/^https?:\/\//.test(avatar)) return avatar;

  try {
    const file = path.join(process.cwd(), "public", avatar);
    if (!compact) {
      const format: "png" | "jpg" = avatar.toLowerCase().endsWith(".png")
        ? "png"
        : "jpg";
      return { data: readFileSync(file), format };
    }

    const data = await sharp(file)
      .rotate()
      .resize({
        width: AVATAR_SIZE.width * AVATAR_DENSITY,
        height: AVATAR_SIZE.height * AVATAR_DENSITY,
        fit: "cover",
      })
      .flatten({ background: color.avatarBg })
      .jpeg({ quality: 88 })
      .toBuffer();
    return { data, format: "jpg" as const };
  } catch {
    return null;
  }
};

/**
 * The same lucide glyphs the web sheet uses (`lucide-react` 1.33 icon nodes),
 * redrawn as PDF vectors — react-pdf cannot render the React icon components.
 */
const icons = {
  phone: [
    <Path
      key="p"
      d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"
    />,
  ],
  mail: [
    <Path key="p" d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />,
    <Rect key="r" x="2" y="4" width="20" height="16" rx="2" />,
  ],
  cake: [
    <Path key="a" d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />,
    <Path key="b" d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />,
    <Path key="c" d="M2 21h20" />,
    <Path key="d" d="M7 8v3" />,
    <Path key="e" d="M12 8v3" />,
    <Path key="f" d="M17 8v3" />,
    <Path key="g" d="M7 4h.01" />,
    <Path key="h" d="M12 4h.01" />,
    <Path key="i" d="M17 4h.01" />,
  ],
  mapPin: [
    <Path
      key="p"
      d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"
    />,
    <Circle key="c" cx="12" cy="10" r="3" />,
  ],
  link: [
    <Path key="a" d="M9 17H7A5 5 0 0 1 7 7h2" />,
    <Path key="b" d="M15 7h2a5 5 0 1 1 0 10h-2" />,
    <Line key="c" x1="8" x2="16" y1="12" y2="12" />,
  ],
};

type IconName = keyof typeof icons;

// Stroke and fill go on every shape: react-pdf does not inherit them from
// <Svg> the way a browser does, so the outlines came out as solid blobs.
const iconStroke = {
  stroke: color.primary,
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  fill: "none",
} as const;

const Icon = ({ name }: { name: IconName }) => (
  <Svg viewBox="0 0 24 24" width={9} height={9}>
    {icons[name].map((shape) => React.cloneElement(shape, iconStroke))}
  </Svg>
);

type SectionProps = {
  title: string;
  children: React.ReactNode;
  /**
   * Glue the heading to the whole first entry (default) — right for short,
   * unbreakable entries. Turn off for a long entry that may flow across pages;
   * the heading then only asks for a few lines of room below it.
   */
  keepWithFirst?: boolean;
};

/**
 * Never strands a heading at the bottom of a page with its content on the
 * next. (`minPresenceAhead` alone does not help when the first entry is itself
 * `wrap={false}`, hence the glued block.)
 */
const Section = ({ title, children, keepWithFirst = true }: SectionProps) => {
  const heading = (
    <View
      style={styles.sectionTitleRow}
      minPresenceAhead={keepWithFirst ? undefined : 72}
    >
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.sectionBar} />
      <View style={styles.sectionLine} />
    </View>
  );

  if (!keepWithFirst) {
    return (
      <View style={styles.section}>
        {heading}
        {children}
      </View>
    );
  }

  const [first, ...rest] = React.Children.toArray(children);
  return (
    <View style={styles.section}>
      <View wrap={false}>
        {heading}
        {first}
      </View>
      {rest}
    </View>
  );
};

const Bullets = ({ items }: { items: string[] }) => (
  <>
    {trimmed(items).map((item, index) => (
      // `wrap={false}`: a block that may break across pages must not leave the
      // dot of a bullet stranded at the foot of one with its text on the next.
      <View key={index} style={styles.bulletRow} wrap={false} minPresenceAhead={28}>
        <Text style={styles.bulletDot}>•</Text>
        <Text style={styles.bulletText}>{item}</Text>
      </View>
    ))}
  </>
);

export type CvPdfProps = {
  cv: CvModel;
  /** Loaded beforehand: react-pdf components cannot be async. */
  avatar: Awaited<ReturnType<typeof loadAvatar>>;
};

export const CvPdf = ({ cv, avatar }: CvPdfProps) => {
  const contacts = (
    [
      {
        icon: "phone",
        value: cv.phone,
        href: `tel:${cv.phone.replace(/\s/g, "")}`,
      },
      { icon: "mail", value: cv.email, href: `mailto:${cv.email}` },
      { icon: "cake", value: cv.birthday },
      { icon: "mapPin", value: cv.location },
    ] satisfies { icon: IconName; value: string; href?: string }[]
  ).filter((contact) => hasText(contact.value));
  const links = cv.links.filter((link) => hasText(link.url));
  const objective = trimmed(cv.objective);
  const siteOrigin = cv.links
    .find((link) => link.label.trim().toLowerCase() === "portfolio")
    ?.url.trim();

  return (
    <Document
      title={`${cv.name} — CV`}
      author={cv.name}
      subject={cv.title}
      language="en"
    >
      <Page size="A4" style={styles.page}>
        <View style={styles.topAccent} fixed />
        {/* Two fixed <Text>s rather than one fixed row <View>: react-pdf 4.9
            silently drops a `fixed` + absolutely positioned View, footer and
            page numbers included. */}
        <Text style={[styles.footer, { left: 36 }]} fixed>
          {cv.name}
          {hasText(cv.title) ? ` · ${cv.title}` : ""}
        </Text>
        <Text
          style={[styles.footer, { left: 36, right: 36, textAlign: "right" }]}
          fixed
          render={({ pageNumber, totalPages }) =>
            `Page ${pageNumber} / ${totalPages}`
          }
        />

        <View style={styles.header}>
          {avatar && (
            <View style={styles.avatarFrame}>
              {/* react-pdf's <Image> is not an <img>: it has no `alt` prop to set. */}
              {/* eslint-disable-next-line jsx-a11y/alt-text */}
              <Image src={avatar} style={styles.avatar} />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{cv.name}</Text>
            {hasText(cv.title) && <Text style={styles.title}>{cv.title}</Text>}
            <View style={styles.metaRow}>
              {contacts.map(({ icon, value, href }, index) => (
                <View key={index} style={styles.metaItem}>
                  <Icon name={icon} />
                  {href ? (
                    <Link src={href} style={styles.metaLink}>
                      {value}
                    </Link>
                  ) : (
                    <Text style={styles.metaText}>{value}</Text>
                  )}
                </View>
              ))}
            </View>
            {links.length > 0 && (
              <View style={[styles.metaRow, { marginTop: 4 }]}>
                {links.map((link, index) => (
                  <View key={index} style={styles.metaItem}>
                    <Icon name="link" />
                    <Link src={link.url} style={styles.accentLink}>
                      {displayUrl(link.url)}
                    </Link>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {objective.length > 0 && (
          <Section title="Objective">
            {objective.map((paragraph, index) => (
              <Text key={index} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
          </Section>
        )}

        {cv.education.length > 0 && (
          <Section title="Education">
            {cv.education.map((edu, index) => (
              <View key={index} style={styles.item} wrap={false}>
                <View style={styles.itemHead}>
                  <Text style={styles.itemName}>{edu.school}</Text>
                  <Text style={styles.itemDate}>{edu.period}</Text>
                </View>
                <Text style={styles.line}>
                  {[
                    hasText(edu.major) ? `Major: ${edu.major}` : "",
                    hasText(edu.specialty) ? `Specialty: ${edu.specialty}` : "",
                    hasText(edu.gpa) ? `GPA: ${edu.gpa}` : "",
                  ]
                    .filter(Boolean)
                    .join("  ·  ")}
                </Text>
              </View>
            ))}
          </Section>
        )}

        {cv.certifications.length > 0 && (
          <Section title="Certifications">
            {cv.certifications.map((cert, index) => {
              const certLinks = [
                { label: "Demo", url: cert.demoUrl },
                { label: "Certificate", url: cert.url },
              ]
                .map(({ label, url }) => {
                  const href = absoluteUrl(url, siteOrigin);
                  return href ? { label, url: href } : null;
                })
                .filter((link) => link !== null);
              return (
                <View key={index} style={styles.certItem} wrap={false}>
                  <View style={styles.itemHead}>
                    <Text style={styles.itemName}>{cert.name}</Text>
                    <Text style={styles.itemDate}>{cert.date}</Text>
                  </View>
                  {hasText(cert.issuer) && (
                    <Text style={styles.line}>{cert.issuer}</Text>
                  )}
                  {certLinks.length > 0 && (
                    <View style={[styles.metaRow, { marginTop: 2, rowGap: 2.5 }]}>
                      {certLinks.map((link) => (
                        <View key={link.url} style={styles.metaItem}>
                          <Icon name="link" />
                          <Text style={styles.metaText}>{link.label}:</Text>
                          <Link src={link.url} style={styles.accentLink}>
                            {displayUrl(link.url)}
                          </Link>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
          </Section>
        )}

        {cv.skills.length > 0 && (
          <Section title="Skills">
            {cv.skills.map((group, index) => (
              <View key={index} style={styles.skillRow} wrap={false}>
                <Text style={styles.skillLabel}>{group.label}</Text>
                <View style={styles.chips}>
                  {trimmed(group.items).map((item, itemIndex) => (
                    <Text key={itemIndex} style={styles.chip}>
                      {item}
                    </Text>
                  ))}
                </View>
              </View>
            ))}
          </Section>
        )}

        {cv.experiences.length > 0 && (
          <Section title="Experience" keepWithFirst>
            {cv.experiences.map((exp, index) => (
              <View key={index} style={styles.item} wrap={false}>
                <View style={styles.itemHead}>
                  <Text style={styles.itemName}>{exp.company}</Text>
                  <Text style={styles.itemDate}>{exp.period}</Text>
                </View>
                <Text style={styles.role}>{exp.role}</Text>
                {hasText(exp.note) && (
                  <Text style={styles.note}>{exp.note}</Text>
                )}
                <Bullets items={exp.highlights} />
              </View>
            ))}
          </Section>
        )}

        {cv.projects.length > 0 && (
          <Section title="Projects">
            {cv.projects.map((project, index) => {
              const stack = trimmed(project.stack);
              const isLast = index === cv.projects.length - 1;
              return (
                <View
                  key={index}
                  style={isLast ? [styles.projectItem, styles.projectItemLast] : styles.projectItem}
                  wrap={false}
                >
                  <View style={styles.itemHead}>
                    <Text style={styles.itemName}>{project.name}</Text>
                    <Text style={styles.itemDate}>
                      {[project.kind, project.period]
                        .filter(hasText)
                        .join("  ·  ")}
                    </Text>
                  </View>
                  {(hasText(project.role) || stack.length > 0 || hasText(project.url)) && (
                    <View style={styles.metaBlock}>
                      {hasText(project.role) && (
                        <Text style={styles.line}>
                          <Text style={styles.label}>Role: </Text>
                          {project.role}
                        </Text>
                      )}
                      {stack.length > 0 && (
                        <Text style={styles.line}>
                          <Text style={styles.label}>Tech stack: </Text>
                          {stack.join(", ")}
                        </Text>
                      )}
                      {hasText(project.url) && (
                        <Text style={styles.line}>
                          <Text style={styles.label}>Website: </Text>
                          <Link src={project.url.trim()} style={styles.accentLink}>
                            {displayUrl(project.url)}
                          </Link>
                        </Text>
                      )}
                    </View>
                  )}
                  <Bullets items={project.highlights} />
                </View>
              );
            })}
          </Section>
        )}
      </Page>
    </Document>
  );
};

export type RenderCvPdfOptions = {
  /** Shrink the photo so the file fits upload limits. Off by default. */
  compact?: boolean;
};

export const renderCvPdf = async (
  cv: CvModel,
  { compact = false }: RenderCvPdfOptions = {}
) =>
  renderToBuffer(
    <CvPdf cv={cv} avatar={await loadAvatar(cv.avatar, compact)} />
  );
