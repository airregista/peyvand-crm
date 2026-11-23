import * as React from "react";
import { cn } from "@/lib/utils";

export type LogoVariant =
  | "adaptive"
  | "light"
  | "dark"
  | "mono-black"
  | "mono-white"
  | "horizontal"
  | "icon";

export type LogoSize = "xs" | "sm" | "md" | "lg" | "xl" | number;

export interface PeyvandLogoProps extends React.SVGProps<SVGSVGElement> {
  variant?: LogoVariant;
  size?: LogoSize;
  showWordmark?: boolean;
  className?: string;
  alt?: string;
}

const SIZE_CONFIG: Record<
  "xs" | "sm" | "md" | "lg" | "xl",
  { dimension: number; squareClass: string; horizontalClass: string }
> = {
  xs: { dimension: 20, squareClass: "h-5 w-5", horizontalClass: "h-5 w-[68px]" },
  sm: { dimension: 24, squareClass: "h-6 w-6", horizontalClass: "h-6 w-[81px]" },
  md: { dimension: 32, squareClass: "h-8 w-8", horizontalClass: "h-8 w-[108px]" },
  lg: { dimension: 40, squareClass: "h-10 w-10", horizontalClass: "h-10 w-[135px]" },
  xl: { dimension: 48, squareClass: "h-12 w-12", horizontalClass: "h-12 w-[162px]" },
};

const PALETTES = {
  light: {
    sec: "hsl(var(--muted-foreground))",
    pri: "hsl(var(--primary))",
    accent: "hsl(var(--accent))",
    centerFill: "hsl(var(--card))",
    centerStroke: "hsl(var(--primary))",
    wordmarkPri: "hsl(var(--foreground))",
    wordmarkSec: "hsl(var(--muted-foreground))",
  },
  dark: {
    sec: "hsl(var(--muted-foreground))",
    pri: "hsl(var(--primary))",
    accent: "hsl(var(--accent))",
    centerFill: "hsl(var(--card))",
    centerStroke: "hsl(var(--foreground))",
    wordmarkPri: "hsl(var(--foreground))",
    wordmarkSec: "hsl(var(--muted-foreground))",
  },
  "mono-black": {
    sec: "currentColor",
    pri: "currentColor",
    accent: "currentColor",
    centerFill: "hsl(var(--card))",
    centerStroke: "currentColor",
    wordmarkPri: "currentColor",
    wordmarkSec: "currentColor",
  },
  "mono-white": {
    sec: "currentColor",
    pri: "currentColor",
    accent: "currentColor",
    centerFill: "hsl(var(--card))",
    centerStroke: "currentColor",
    wordmarkPri: "currentColor",
    wordmarkSec: "currentColor",
  },
};

function renderAdaptiveEmblem() {
  return (
    <>
      <g stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" opacity="0.55">
        <path d="M 52 92 C 66 96 76 96 90 110" />
        <path d="M 204 164 C 190 160 180 160 166 146" />
        <path d="M 197 48 H 178 C 162 48 158 58 158 72 C 158 82 152 86 147 92 C 141 99 143 108 149 111" />
        <path d="M 191 96 H 182 C 172 96 168 112 156 112 C 151 112 147 110 145 107" />
        <path d="M 128 57 V 102 M 128 86 Q 124 73 112 72 V 91" />
        <path d="M 197 128 H 154 M 168 128 Q 186 128 188 108" />
        <path d="M 128 199 V 156 M 128 170 Q 132 183 144 184 V 165" />
        <line x1="173" y1="173" x2="139" y2="139" />
      </g>
      <g stroke="currentColor" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 59 48 H 78 C 94 48 98 58 98 72 C 98 82 104 86 109 92 C 116 100 112 112 98 112 H 80 C 62 112 48 96 48 78 V 59" />
        <path d="M 197 208 H 178 C 162 208 158 198 158 184 C 158 174 152 170 147 164 C 140 156 144 144 158 144 H 176 C 194 144 208 160 208 178 V 197" />
        <path d="M 59 208 H 78 C 94 208 98 198 98 184 C 98 174 104 170 109 164 C 115 157 113 148 107 145" />
        <path d="M 65 160 H 74 C 84 160 88 144 100 144 C 105 144 109 146 111 149" />
        <path d="M 110 184 Q 128 182 128 156" />
        <path d="M 59 128 H 102 M 88 128 Q 70 128 68 148" />
        <line x1="172" y1="84" x2="139" y2="117" />
        <line x1="83" y1="83" x2="117" y2="117" />
        <line x1="84" y1="172" x2="117" y2="139" />
      </g>
      <g fill="currentColor">
        <path opacity="0.55" d="M 118 97 L 128 111 L 138 97 Z M 159 118 L 145 128 L 159 138 Z" />
        <path d="M 118 159 L 128 145 L 138 159 Z M 97 118 L 111 128 L 97 138 Z" />
        <circle opacity="0.55" cx="128" cy="48" r="10.5" />
        <circle opacity="0.55" cx="128" cy="208" r="10.5" />
        <circle opacity="0.55" cx="200" cy="96" r="9.5" />
        <circle opacity="0.55" cx="180" cy="180" r="10" />
        <circle cx="56" cy="160" r="9.5" />
        <circle cx="76" cy="76" r="10" />
      </g>
      <g stroke="currentColor" strokeWidth="6.5">
        <circle cx="48" cy="48" r="8.5" />
        <circle opacity="0.55" cx="208" cy="48" r="8.5" />
        <circle cx="208" cy="208" r="8.5" />
        <circle cx="48" cy="208" r="8.5" />
        <circle opacity="0.55" cx="208" cy="128" r="8.5" />
        <circle cx="48" cy="128" r="8.5" />
        <circle cx="180" cy="76" r="8.5" />
        <circle cx="76" cy="180" r="8.5" />
      </g>
      <circle cx="128" cy="128" r="11" stroke="currentColor" strokeWidth="8" />
    </>
  );
}

function renderColorEmblem(palette: (typeof PALETTES)["light"]) {
  return (
    <>
      <g stroke={palette.sec} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 52 92 C 66 96 76 96 90 110 M 204 164 C 190 160 180 160 166 146" />
        <path d="M 197 48 H 178 C 162 48 158 58 158 72 C 158 82 152 86 147 92 C 141 99 143 108 149 111" />
        <path d="M 191 96 H 182 C 172 96 168 112 156 112 C 151 112 147 110 145 107" />
        <path d="M 128 57 V 102 M 128 86 Q 124 73 112 72 V 91" />
        <path d="M 197 128 H 154 M 168 128 Q 186 128 188 108" />
        <path d="M 128 199 V 156 M 128 170 Q 132 183 144 184 V 165" />
        <line x1="173" y1="173" x2="139" y2="139" />
      </g>
      <g stroke={palette.pri} strokeWidth="8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 59 48 H 78 C 94 48 98 58 98 72 C 98 82 104 86 109 92 C 116 100 112 112 98 112 H 80 C 62 112 48 96 48 78 V 59" />
        <path d="M 197 208 H 178 C 162 208 158 198 158 184 C 158 174 152 170 147 164 C 140 156 144 144 158 144 H 176 C 194 144 208 160 208 178 V 197" />
        <path d="M 59 208 H 78 C 94 208 98 198 98 184 C 98 174 104 170 109 164 C 115 157 113 148 107 145" />
        <path d="M 65 160 H 74 C 84 160 88 144 100 144 C 105 144 109 146 111 149" />
        <path d="M 110 184 Q 128 182 128 156 M 59 128 H 102 M 88 128 Q 70 128 68 148" />
        <line x1="172" y1="84" x2="139" y2="117" />
      </g>
      <g stroke={palette.accent} strokeWidth="8" strokeLinecap="round">
        <line x1="83" y1="83" x2="117" y2="117" />
        <line x1="84" y1="172" x2="117" y2="139" />
      </g>
      <path fill={palette.sec} d="M 118 97 L 128 111 L 138 97 Z M 159 118 L 145 128 L 159 138 Z" />
      <path fill={palette.pri} d="M 118 159 L 128 145 L 138 159 Z M 97 118 L 111 128 L 97 138 Z" />
      <circle cx="48" cy="48" r="8.5" fill={palette.sec} stroke={palette.pri} strokeWidth="6.5" />
      <circle cx="208" cy="48" r="8.5" fill={palette.accent} stroke={palette.sec} strokeWidth="6.5" />
      <circle cx="208" cy="208" r="8.5" fill={palette.accent} stroke={palette.pri} strokeWidth="6.5" />
      <circle cx="48" cy="208" r="8.5" fill={palette.accent} stroke={palette.pri} strokeWidth="6.5" />
      <circle cx="128" cy="48" r="10.5" fill={palette.sec} />
      <circle cx="208" cy="128" r="8.5" fill={palette.pri} stroke={palette.sec} strokeWidth="6.5" />
      <circle cx="128" cy="208" r="10.5" fill={palette.sec} />
      <circle cx="48" cy="128" r="8.5" fill={palette.accent} stroke={palette.pri} strokeWidth="6.5" />
      <circle cx="200" cy="96" r="9.5" fill={palette.sec} />
      <circle cx="56" cy="160" r="9.5" fill={palette.pri} />
      <circle cx="76" cy="76" r="10" fill={palette.accent} />
      <circle cx="180" cy="76" r="8.5" fill={palette.accent} stroke={palette.pri} strokeWidth="6.5" />
      <circle cx="180" cy="180" r="10" fill={palette.sec} />
      <circle cx="76" cy="180" r="8.5" fill={palette.accent} stroke={palette.pri} strokeWidth="6.5" />
      <circle cx="128" cy="128" r="11" fill={palette.centerFill} stroke={palette.centerStroke} strokeWidth="8" />
    </>
  );
}

export function PeyvandLogo({
  variant = "adaptive",
  size = "md",
  showWordmark = false,
  className,
  alt,
  role = "img",
  "aria-label": ariaLabel,
  ...props
}: PeyvandLogoProps): React.JSX.Element {
  const isHorizontal = variant === "horizontal" || showWordmark;
  const accessibleLabel = alt ?? ariaLabel ?? "لوگوی نرم‌افزار مدیریت ارتباط با مشتری پیوند";

  let numericWidth: number;
  let numericHeight: number;
  let sizeClass = "";

  if (typeof size === "number") {
    numericHeight = size;
    numericWidth = isHorizontal ? Math.round(size * (540 / 160)) : size;
  } else {
    const config = SIZE_CONFIG[size] ?? SIZE_CONFIG.md;
    numericHeight = config.dimension;
    numericWidth = isHorizontal
      ? Math.round(config.dimension * (540 / 160))
      : config.dimension;
    sizeClass = isHorizontal ? config.horizontalClass : config.squareClass;
  }

  // Horizontal lockup rendering
  if (isHorizontal) {
    const isMonoBlack = variant === "mono-black";
    const isMonoWhite = variant === "mono-white";
    const isLight = variant === "light";
    const isDark = variant === "dark";

    let textPri = "hsl(var(--foreground))";
    let textSec = "hsl(var(--muted-foreground))";
    let textSecOpacity = 0.6;
    let accentBar = "hsl(var(--accent))";

    if (isMonoBlack || isMonoWhite) {
      textPri = "currentColor";
      textSec = "currentColor";
      textSecOpacity = 0.8;
      accentBar = "currentColor";
    } else if (isLight || isDark) {
      textPri = "hsl(var(--foreground))";
      textSec = "hsl(var(--muted-foreground))";
      textSecOpacity = 1;
      accentBar = "hsl(var(--accent))";
    }

    const palette = isLight
      ? PALETTES.light
      : isDark
      ? PALETTES.dark
      : isMonoBlack
      ? PALETTES["mono-black"]
      : isMonoWhite
      ? PALETTES["mono-white"]
      : null;

    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 540 160"
        width={numericWidth}
        height={numericHeight}
        fill="none"
        role={role}
        aria-label={accessibleLabel}
        className={cn("inline-block shrink-0 select-none", sizeClass, className)}
        {...props}
      >
        <title>{accessibleLabel}</title>
        <g transform="translate(8 8) scale(0.5625)">
          {palette ? renderColorEmblem(palette) : renderAdaptiveEmblem()}
        </g>
        <text
          x="172"
          y="88"
          fontFamily="Vazirmatn, Inter, system-ui, sans-serif"
          fontSize="46"
          fontWeight="800"
          letterSpacing="-1"
          fill={textPri}
        >
          PEYVAND
        </text>
        <rect x="174" y="104" width="38" height="4" rx="2" fill={accentBar} />
        <text
          x="222"
          y="111"
          fontFamily="Vazirmatn, Inter, system-ui, sans-serif"
          fontSize="16"
          fontWeight="600"
          letterSpacing="3"
          fill={textSec}
          opacity={textSecOpacity}
        >
          CLOUD CRM
        </text>
      </svg>
    );
  }

  // Square emblem rendering (adaptive, icon, light, dark, mono-black, mono-white)
  const isColorVariant =
    variant === "light" ||
    variant === "dark" ||
    variant === "mono-black" ||
    variant === "mono-white";

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 256 256"
      width={numericWidth}
      height={numericHeight}
      fill="none"
      role={role}
      aria-label={accessibleLabel}
      className={cn("inline-block shrink-0 select-none", sizeClass, className)}
      {...props}
    >
      <title>{accessibleLabel}</title>
      {isColorVariant
        ? renderColorEmblem(PALETTES[variant])
        : renderAdaptiveEmblem()}
    </svg>
  );
}
