import { ArrowUpRight, Award, GraduationCap, Mail, MapPin } from "lucide-react";

import { cvData } from "~/data/cv";
import { projectData } from "~/data/projects";
import { profileData, socialData } from "~/data/site";

import type { RoomDetailsProps } from "./type";

const ExperienceDetails = () => (
  <div className="room-detail-stack">
    {cvData.experiences.map((item) => (
      <div key={item.company} className="room-detail-entry">
        <div className="room-detail-entry-head">
          <strong>{item.role}</strong>
          <span>{item.period}</span>
        </div>
        <p className="room-detail-entry-sub">{item.company}</p>
        {item.note && <p className="room-detail-muted">{item.note}</p>}
        <ul className="room-detail-list">
          {item.highlights.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </div>
    ))}
  </div>
);

const ProjectsDetails = () => (
  <div className="room-detail-stack">
    {cvData.projects.map((item) => (
      <div key={item.name} className="room-detail-entry">
        <div className="room-detail-entry-head">
          <strong>{item.name}</strong>
          <span>{item.period}</span>
        </div>
        <p className="room-detail-entry-sub">{item.kind} · {item.role}</p>
        {item.highlights[0] && <p className="room-detail-muted">{item.highlights[0]}</p>}
        <div className="room-detail-tags">{item.stack.map((name) => <span key={name}>{name}</span>)}</div>
      </div>
    ))}
    <p className="room-detail-label">Side projects</p>
    <div className="room-detail-links">
      {projectData.filter((item) => item.featured).map((item) => {
        const link = item.links.find((entry) => entry.kind === "website") ?? item.links[0];
        return link ? (
          <a key={item.slug} href={link.url} target="_blank" rel="noopener noreferrer">
            {item.title}<ArrowUpRight size={13} />
          </a>
        ) : null;
      })}
    </div>
  </div>
);

const EducationDetails = () => (
  <div className="room-detail-stack">
    {cvData.education.map((item) => (
      <div key={item.school} className="room-detail-entry">
        <div className="room-detail-entry-head">
          <strong><GraduationCap size={15} />{item.specialty}</strong>
          <span>{item.period}</span>
        </div>
        <p className="room-detail-entry-sub">{item.school}</p>
        <div className="room-detail-stats">
          <span><small>Major</small>{item.major}</span>
          <span><small>GPA</small>{item.gpa}</span>
        </div>
      </div>
    ))}
    <p className="room-detail-label">Certifications</p>
    <ul className="room-detail-certs">
      {cvData.certifications.map((item) => (
        <li key={item.name}>
          <Award size={14} />
          <span><strong>{item.name}</strong><small>{item.issuer}</small></span>
          {item.url && (
            <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label={`Certificate: ${item.name}`}>
              <ArrowUpRight size={14} />
            </a>
          )}
        </li>
      ))}
    </ul>
  </div>
);

const ContactDetails = () => (
  <div className="room-detail-stack">
    <p className="room-detail-muted">Have an idea, a question, or a project in mind? I&apos;d love to hear about it.</p>
    <a className="room-detail-email" href={`mailto:${profileData.email}`}>
      <Mail size={16} />{profileData.email}<ArrowUpRight size={15} />
    </a>
    <div className="room-detail-links">
      {socialData.filter((item) => item.title !== "Email").map((item) => (
        <a key={item.title} href={item.href} target="_blank" rel="noopener noreferrer">
          {item.title} <small>{item.handle}</small><ArrowUpRight size={13} />
        </a>
      ))}
    </div>
    <p className="room-detail-small"><MapPin size={12} />{profileData.location.toUpperCase()} · GMT+7</p>
  </div>
);

const details = {
  experience: ExperienceDetails,
  projects: ProjectsDetails,
  education: EducationDetails,
  contact: ContactDetails,
};

export const RoomDetails = ({ selected }: RoomDetailsProps) => {
  const Details = details[selected];
  return <Details />;
};
