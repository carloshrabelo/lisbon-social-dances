// Small built-in icons, so the components do not depend on an icon library.
import type { SVGProps } from 'react'

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.25,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

export const CaretLeftIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

export const CaretRightIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M9 5l7 7-7 7" />
  </svg>
)

export const CalendarIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} strokeWidth={1.75} {...props}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
)

export const CaretDownIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M5 9l7 7 7-7" />
  </svg>
)

export const CaretDoubleLeftIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M12 5l-7 7 7 7M19 5l-7 7 7 7" />
  </svg>
)

export const CaretDoubleRightIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M12 5l7 7-7 7M5 5l7 7-7 7" />
  </svg>
)

export const CheckIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} strokeWidth={3.5} {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)

export const MinusIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} strokeWidth={3.5} {...props}>
    <path d="M6 12h12" />
  </svg>
)

export const PlusIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} strokeWidth={3} {...props}>
    <path d="M12 5v14M5 12h14" />
  </svg>
)

export const XIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} strokeWidth={2.75} {...props}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
)

const starPath = 'M12 2.8l2.85 5.78 6.37.93-4.61 4.49 1.09 6.35L12 17.35l-5.7 3 1.09-6.35-4.61-4.49 6.37-.93z'

export const StarIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth={1.5} strokeLinejoin="round" {...props}>
    <path d={starPath} />
  </svg>
)

export const MagnifyingGlassIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5" />
  </svg>
)

const outline = { ...base, strokeWidth: 2 } as const

export const CaretUpIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M5 15l7-7 7 7" />
  </svg>
)

export const ArrowUpIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M12 19.5V5M5.5 11.5L12 5l6.5 6.5" />
  </svg>
)

export const ArrowDownIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M12 4.5V19M5.5 12.5L12 19l6.5-6.5" />
  </svg>
)

export const DotsThreeIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </svg>
)

export const EyeIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

export const EyeSlashIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M4 4l16 16M9.9 6A9.6 9.6 0 0112 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 01-2.6 3.4M6.6 7.4A16.6 16.6 0 002.5 12S6 18.5 12 18.5a9.2 9.2 0 004.7-1.3M9.9 9.9a3 3 0 004.2 4.2" />
  </svg>
)

export const UploadIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M12 15.5V4M7 8.5L12 3.5l5 5M4 15v3.5A2 2 0 006 20.5h12a2 2 0 002-2V15" />
  </svg>
)

export const DownloadIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M12 3.5V15M7 10.5l5 5 5-5M4 15v3.5A2 2 0 006 20.5h12a2 2 0 002-2V15" />
  </svg>
)

export const TrashIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M4 6.5h16M9.5 6.5V4.5h5v2M6 6.5l1 13a1.5 1.5 0 001.5 1.5h7a1.5 1.5 0 001.5-1.5l1-13M10 10.5v6M14 10.5v6" />
  </svg>
)

export const ClockIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
)

export const InfoIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5M12 7.75v.01" strokeWidth={2.5} />
  </svg>
)

export const QuestionIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.75 9.5a2.4 2.4 0 1 1 3.4 2.2c-.7.33-1.15.9-1.15 1.65v.4M12 16.75v.01" strokeWidth={2.5} />
  </svg>
)

export const WarningIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M10.3 4.2a2 2 0 013.4 0l7.5 13a2 2 0 01-1.7 3H4.5a2 2 0 01-1.7-3z" />
    <path d="M12 9.5v4.5M12 17v.01" strokeWidth={2.5} />
  </svg>
)

export const CheckCircleIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M8.25 12.25l2.5 2.5 5-5" strokeWidth={2.5} />
  </svg>
)

export const XCircleIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9 9l6 6M15 9l-6 6" strokeWidth={2.5} />
  </svg>
)

export const FileIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M13.5 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8.5z" />
    <path d="M13.5 3v5.5H19" />
  </svg>
)

export const ImageIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
    <circle cx="9" cy="9.5" r="1.75" />
    <path d="M3.5 16.5l4.5-4.5 4 4 3-3 5.5 5.5" />
  </svg>
)

export const CopyIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
    <path d="M15.5 8.5V6A2.5 2.5 0 0013 3.5H6A2.5 2.5 0 003.5 6v7A2.5 2.5 0 006 15.5h2.5" />
  </svg>
)

export const ArrowClockwiseIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M19.5 12a7.5 7.5 0 11-2.2-5.3L20 9.5" />
    <path d="M20 4v5.5h-5.5" />
  </svg>
)

export const ArrowCounterClockwiseIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M4.5 12a7.5 7.5 0 102.2-5.3L4 9.5" />
    <path d="M4 4v5.5h5.5" />
  </svg>
)

export const MagnifyingGlassPlusIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5M8 11h6M11 8v6" />
  </svg>
)

export const MagnifyingGlassMinusIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M16 16l4.5 4.5M8 11h6" />
  </svg>
)

export const FolderIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <path d="M3.5 7A2 2 0 015.5 5h4l2 2.5h7a2 2 0 012 2V17a2 2 0 01-2 2h-13a2 2 0 01-2-2z" />
  </svg>
)

export const UserIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="8.5" r="4" />
    <path d="M4.5 20a7.5 7.5 0 0115 0" />
  </svg>
)

export const GearIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...outline} {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.5l1.6 2.4 2.8-.7.7 2.8 2.4 1.6-1.3 2.4 1.3 2.4-2.4 1.6-.7 2.8-2.8-.7L12 21.5l-1.6-2.4-2.8.7-.7-2.8-2.4-1.6L5.8 12 4.5 9.6l2.4-1.6.7-2.8 2.8.7z" />
  </svg>
)

export const PauseIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <rect x="6" y="5" width="4" height="14" rx="1.25" />
    <rect x="14" y="5" width="4" height="14" rx="1.25" />
  </svg>
)

export const PlayIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" {...props}>
    <path d="M7.5 4.8a1 1 0 011.5-.86l10.4 6.2a1 1 0 010 1.72L9 18.06a1 1 0 01-1.5-.86z" />
  </svg>
)

// Text formatting and editing, used by the Rich Text Editor toolbar.

export const BoldIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7zM7 12h7a3.5 3.5 0 0 1 0 7H7z" />
  </svg>
)

export const ItalicIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M10 5h8M6 19h8M14.5 5l-5 14" />
  </svg>
)

export const StrikeIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M4 12h16M16.5 7.5C16 5.9 14.3 5 12 5c-2.8 0-4.5 1.3-4.5 3.2 0 1.6 1 2.5 3 3.2M8 16.2c.6 1.7 2.2 2.8 4.2 2.8 2.9 0 4.6-1.3 4.6-3.3 0-.8-.3-1.5-.8-2" />
  </svg>
)

export const CodeIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5" />
  </svg>
)

export const CodeBlockIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <rect x="3" y="4" width="18" height="16" rx="3" />
    <path d="m9 10-2 2 2 2M15 10l2 2-2 2" />
  </svg>
)

export const BulletListIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M10 6h10M10 12h10M10 18h10" />
    <circle cx="5" cy="6" r="1" fill="currentColor" />
    <circle cx="5" cy="12" r="1" fill="currentColor" />
    <circle cx="5" cy="18" r="1" fill="currentColor" />
  </svg>
)

export const NumberedListIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M11 6h9M11 12h9M11 18h9M4 5l1.5-1v5M4 14.5a1.5 1.5 0 1 1 2.6 1L4 19h3" />
  </svg>
)

export const QuoteIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M10 11H6.5a1.5 1.5 0 0 1-1.5-1.5v-2A1.5 1.5 0 0 1 6.5 6h2A1.5 1.5 0 0 1 10 7.5V12c0 3-1.5 5-4.5 6M19 11h-3.5a1.5 1.5 0 0 1-1.5-1.5v-2A1.5 1.5 0 0 1 15.5 6h2A1.5 1.5 0 0 1 19 7.5V12c0 3-1.5 5-4.5 6" />
  </svg>
)

export const AtIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <circle cx="12" cy="12" r="3.5" />
    <path d="M15.5 12v1.5a2.5 2.5 0 0 0 5 0V12a8.5 8.5 0 1 0-3.4 6.8" />
  </svg>
)

export const HashIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M5 9h15M4 15h15M10 4 8 20M16 4l-2 16" />
  </svg>
)

export const UndoIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
  </svg>
)

export const RedoIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
  </svg>
)

/** Two chevrons pointing apart: "expand". */
export const CaretUpDownIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M7 9l5-5 5 5M7 15l5 5 5-5" />
  </svg>
)

/** Two chevrons pointing together: "collapse". */
export const CaretDownUpIcon = (props: SVGProps<SVGSVGElement>) => (
  <svg aria-hidden="true" {...base} {...props}>
    <path d="M7 4l5 5 5-5M7 20l5-5 5 5" />
  </svg>
)
