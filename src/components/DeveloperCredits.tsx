import { Box, Mail, Share2 } from "lucide-react";

function InstagramIcon({
  size = 16,
  strokeWidth = 1.75,
}: {
  size?: number;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

const links = [
  {
    href: "mailto:adi.binsheraz@gmail.com",
    label: "Email",
    icon: Mail,
  },
  {
    href: "https://instagram.com/adibinsheraz",
    label: "Instagram",
    icon: InstagramIcon,
  },
  {
    href: "https://adi3d.vercel.app",
    label: "adi3d.vercel.app",
    icon: Box,
  },
  {
    href: "https://adisocial.vercel.app",
    label: "adisocial.vercel.app",
    icon: Share2,
  },
] as const;

export function DeveloperCredits({
  className = "",
  compact = false,
  darkSurface = false,
}: {
  className?: string;
  compact?: boolean;
  darkSurface?: boolean;
}) {
  const muted = darkSurface ? "text-white/75" : "text-[var(--muted)]";
  const strong = darkSurface ? "font-medium text-white" : "font-medium text-[var(--ink)]";
  const iconClass = darkSurface
    ? "inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-white/25 text-white transition-colors duration-150 hover:border-[var(--orange)] hover:text-[var(--orange)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
    : "inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-white text-[var(--muted)] transition-colors duration-150 hover:border-[var(--brand)] hover:text-[var(--brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand)]";

  return (
    <div className={className}>
      {compact ? (
        <p className={`text-[13px] ${muted}`}>
          Developed by <span className={strong}>Adi Bin Sheraz</span>
        </p>
      ) : (
        <div className="space-y-1">
          <p className={`text-[13px] ${muted}`}>
            Developed by <span className={strong}>Adi Bin Sheraz</span>
          </p>
          <p className={`text-[13px] ${muted}`}>
            &copy; {new Date().getFullYear()} KIPS College G-9
          </p>
        </div>
      )}
      <div className={`flex flex-wrap items-center justify-center gap-2 sm:justify-start ${compact ? "mt-2" : "mt-3"}`}>
        {links.map(({ href, label, icon: Icon }) => (
          <a
            key={href}
            href={href}
            target={href.startsWith("mailto:") ? undefined : "_blank"}
            rel={href.startsWith("mailto:") ? undefined : "noreferrer"}
            aria-label={label}
            title={label}
            className={iconClass}
          >
            <Icon size={16} strokeWidth={1.75} />
          </a>
        ))}
      </div>
    </div>
  );
}
