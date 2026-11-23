import type { ReactElement, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

/**
 * lucide-react dropped brand/logo icons a while ago, so these are small
 * hand-drawn stand-ins (not exact trademarked glyphs) rather than an
 * extra icon-pack dependency for four links.
 */
function InstagramIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} {...props}>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M13.5 21v-7.9h2.66l.4-3.1h-3.06V8.1c0-.9.25-1.5 1.53-1.5h1.63V3.85C15.87 3.76 15 3.7 13.98 3.7c-2.29 0-3.86 1.4-3.86 3.96v2.34H7.46v3.1h2.66V21h3.38Z" />
    </svg>
  );
}

function XIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M4.3 4h3.1l4 5.4L15.9 4h2.9l-5.9 7.3L19 20h-3.1l-4.3-5.8L6.9 20H4l6.2-7.6L4.3 4Z" />
    </svg>
  );
}

function YoutubeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      <path d="M21.6 7.6a2.7 2.7 0 0 0-1.9-1.9C18 5.2 12 5.2 12 5.2s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.6 27.6 27.6 0 0 0 2 12a27.6 27.6 0 0 0 .4 4.4 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9A27.6 27.6 0 0 0 22 12a27.6 27.6 0 0 0-.4-4.4ZM10 15.3V8.7L15.7 12 10 15.3Z" />
    </svg>
  );
}

export interface SocialLink {
  label: string;
  href: string;
  Icon: (props: IconProps) => ReactElement;
}

// TODO: swap "#" for the real profile URLs once the accounts exist, and drop
// whichever platforms end up unused.
export const SOCIAL_LINKS: SocialLink[] = [
  { label: "Instagram", href: "#", Icon: InstagramIcon },
  { label: "Facebook", href: "#", Icon: FacebookIcon },
  { label: "X", href: "#", Icon: XIcon },
  { label: "YouTube", href: "#", Icon: YoutubeIcon },
];
