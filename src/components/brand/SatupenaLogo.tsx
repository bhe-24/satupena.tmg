import Image from "next/image";
import { cn } from "@/lib/utils";

interface SatupenaLogoProps {
  size?: number;
  customLogoUrl?: string | null;
  className?: string;
  showWordmark?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

export function SatupenaLogo({
  size = 40,
  customLogoUrl,
  className,
  showWordmark = true,
  subtitle = "Kabupaten Temanggung",
  inverted = false,
}: SatupenaLogoProps) {
  return (
    <div className={cn("inline-flex items-center gap-3", className)}>
      {customLogoUrl ? (
        <span
          className="relative shrink-0 overflow-hidden rounded-lg border border-border bg-surface"
          style={{ width: size, height: size }}
        >
          <Image
            src={customLogoUrl}
            alt="Logo resmi Satupena Temanggung"
            fill
            sizes={`${size}px`}
            className="object-contain p-1"
          />
        </span>
      ) : (
        <svg
          width={size}
          height={size}
          viewBox="0 0 48 48"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="Lambang Satupena Temanggung"
          className="shrink-0"
        >
          <rect
            width="48"
            height="48"
            rx="10"
            fill={inverted ? "#FFFFFF" : "#0F2440"}
          />
          <rect
            x="1.5"
            y="1.5"
            width="45"
            height="45"
            rx="8.5"
            stroke="#B8862D"
            strokeWidth="1.5"
            strokeOpacity="0.65"
          />
          {/* Buku terbuka sederhana */}
          <path
            d="M12 31.5C15.5 29.8 20 29.8 24 32C28 29.8 32.5 29.8 36 31.5V35.5C32.5 33.8 28 33.8 24 36C20 33.8 15.5 33.8 12 35.5V31.5Z"
            fill={inverted ? "#0F2440" : "#FAF9F6"}
            fillOpacity="0.92"
          />
          {/* Mata pena literasi */}
          <path
            d="M24 10L30.5 22.5L24 30.5L17.5 22.5L24 10Z"
            fill="#B8862D"
          />
          <path
            d="M24 10V22.5"
            stroke={inverted ? "#FFFFFF" : "#0F2440"}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <circle
            cx="24"
            cy="22.5"
            r="2"
            fill={inverted ? "#FFFFFF" : "#0F2440"}
          />
        </svg>
      )}

      {showWordmark ? (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              "font-serif text-lg font-semibold tracking-tight",
              inverted ? "text-white" : "text-navy-900"
            )}
          >
            Satupena
          </span>
          <span
            className={cn(
              "mt-0.5 text-[11px] font-medium tracking-wide uppercase",
              inverted ? "text-gold-200" : "text-ink-muted"
            )}
          >
            {subtitle}
          </span>
        </div>
      ) : null}
    </div>
  );
}
