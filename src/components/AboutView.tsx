import type { SiteSettings } from '../lib/types';

type Props = {
  settings: SiteSettings;
  onGoToAll: () => void;
};

/** About 页面：个人介绍、社交媒体账号、联系方式（全部文案与头像可在后台自由编辑） */
export default function AboutView({ settings, onGoToAll }: Props) {
  const { about, ui } = settings;

  return (
    <div className="view view--about">
      <div className="about-scroll" data-scroll-zone="true">
        <div className="about-card">
          <div className="about-left">
            <div className="about-portrait">
              {about.avatarUrl ? (
                <img src={about.avatarUrl} alt={about.heading} />
              ) : (
                <div className="about-portrait__monogram" aria-hidden>
                  <span>{about.avatarMonogram}</span>
                </div>
              )}
            </div>

            <div className="about-eyebrow">{about.eyebrow}</div>
            <h1 className="about-heading">{about.heading}</h1>
            <p className="about-role">{about.role}</p>

            <div className="about-colophon">
              <div className="about-section-label">{about.notesTitle}</div>
              <p>{about.notesBody}</p>
            </div>
          </div>

          <div className="about-right">
            <div className="about-bio">
              {about.bioParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            <div className="about-block">
              <div className="about-section-label">{about.socialsTitle}</div>
              <ul className="about-socials">
                {about.socials.map((item, idx) => (
                  <li key={idx}>
                    <a
                      href={item.url}
                      target={item.url.startsWith('http') ? '_blank' : undefined}
                      rel={item.url.startsWith('http') ? 'noreferrer noopener' : undefined}
                    >
                      <span className="about-socials__label">{item.label}</span>
                      <span className="about-socials__handle">{item.handle}</span>
                      <span className="about-socials__arrow" aria-hidden>↗</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="about-block">
              <div className="about-section-label">{about.contactTitle}</div>
              <a className="about-email" href={`mailto:${about.contactEmail}`}>
                {about.contactEmail}
              </a>
              <p className="about-contact-note">{about.contactNote}</p>
            </div>

            <footer className="about-footer">
              <span>{about.footerNote}</span>
              <button type="button" className="scroll-cue scroll-cue--inline" onClick={onGoToAll}>
                <span>{ui.scrollToAllHint}</span>
                <span aria-hidden>↑</span>
              </button>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
