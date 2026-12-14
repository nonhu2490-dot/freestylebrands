interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showText?: boolean;
}

export function BrandLogo({ size = 'md', showText = true }: BrandLogoProps) {
  const dims = size === 'sm' ? 34 : size === 'lg' ? 48 : 40;
  return (
    <span className="inline-flex items-center gap-3 whitespace-nowrap shrink-0">
      <svg
        width={dims}
        height={dims}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle cx="32" cy="32" r="30" fill="#1A2A4A" stroke="#C5A15A" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="25.5" stroke="#C5A15A" strokeOpacity="0.45" strokeWidth="0.75" />
        {/* Stylized sacred Indian tree / lotus emblem in gold */}
        <path
          d="M32 47V22"
          stroke="#C5A15A"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M32 23C28 23 24 19.5 24 15.5C27.5 15.5 31 18.5 32 23Z"
          fill="#C5A15A"
        />
        <path
          d="M32 23C36 23 40 19.5 40 15.5C36.5 15.5 33 18.5 32 23Z"
          fill="#C5A15A"
        />
        <path
          d="M32 30C26.5 30 21 26.5 20 21C25 21 30 25 32 30Z"
          fill="#C5A15A"
          fillOpacity="0.9"
        />
        <path
          d="M32 30C37.5 30 43 26.5 44 21C39 21 34 25 32 30Z"
          fill="#C5A15A"
          fillOpacity="0.9"
        />
        <path
          d="M32 37C26.5 37 21.5 34.5 19.5 30C24 29.5 29.5 32.5 32 37Z"
          fill="#C5A15A"
          fillOpacity="0.78"
        />
        <path
          d="M32 37C37.5 37 42.5 34.5 44.5 30C40 29.5 34.5 32.5 32 37Z"
          fill="#C5A15A"
          fillOpacity="0.78"
        />
        <path
          d="M23 47.5C26 45.5 29 45 32 45C35 45 38 45.5 41 47.5"
          stroke="#C5A15A"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      {showText && (
        <span className="font-display text-xl sm:text-2xl font-semibold tracking-[0.12em] text-[#1A2A4A]">
          FREESTYLE BRANDS
        </span>
      )}
    </span>
  );
}
