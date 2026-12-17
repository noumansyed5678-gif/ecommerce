type P = { className?: string };

const base = {
  fill: "none",
  stroke: "currentColor",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  viewBox: "0 0 24 24",
  "aria-hidden": true,
};

export const HomeIcon = ({ className = "size-[22px]" }: P) => (
  <svg {...base} strokeWidth={1.8} className={className}>
    <path d="M4 10.5L12 4l8 6.5V20h-5v-6H9v6H4z" />
  </svg>
);

export const DumbbellIcon = ({ className = "size-[22px]" }: P) => (
  <svg {...base} strokeWidth={1.8} className={className}>
    <path d="M3 9v6M6.5 6.5v11M17.5 6.5v11M21 9v6M6.5 12h11" />
  </svg>
);

export const ChartIcon = ({ className = "size-[22px]" }: P) => (
  <svg {...base} strokeWidth={1.8} className={className}>
    <path d="M4 19h16M5 15l4.5-5 3.5 3 6-7" />
  </svg>
);

export const CheckIcon = ({ className = "size-[18px]" }: P) => (
  <svg {...base} strokeWidth={2.6} className={className}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export const PlusIcon = ({ className = "size-5" }: P) => (
  <svg {...base} strokeWidth={2.4} className={className}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const BackIcon = ({ className = "size-5" }: P) => (
  <svg {...base} strokeWidth={2} className={className}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
);

export const ClockIcon = ({ className = "size-[18px]" }: P) => (
  <svg {...base} strokeWidth={2} className={className}>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 2M10 2h4" />
  </svg>
);

export const CloseIcon = ({ className = "size-[18px]" }: P) => (
  <svg {...base} strokeWidth={2} className={className}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const UserIcon = ({ className = "size-5" }: P) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </svg>
);

export const MediaIcon = ({ className = "size-[22px]" }: P) => (
  <svg {...base} strokeWidth={1.8} className={className}>
    <rect x="3" y="5" width="18" height="14" rx="2.5" />
    <circle cx="8.5" cy="10" r="1.5" />
    <path d="M21 15.5l-5-5L6 19" />
  </svg>
);
