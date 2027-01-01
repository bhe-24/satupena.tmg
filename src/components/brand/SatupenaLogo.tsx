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
  subtitle = "Temanggung",
  inverted = false,
}: SatupenaLogoProps) {
  const logoSrc = customLogoUrl?.trim() || "/images/logo-satupena-hd.png";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <span
        className={cn(
          "relative flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-xs",
          inverted
            ? "rounded-[11px] border-2 border-white p-[3px]"
            : "rounded-[12px] border border-border p-1"
        )}
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={logoSrc}
          alt="Logo Resmi Satupena Temanggung"
          className="h-full w-full object-contain"
        />
      </span>

      {showWordmark ? (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              "text-sm font-extrabold tracking-[0.03em] uppercase leading-tight",
              inverted ? "text-white" : "text-navy-900"
            )}
          >
            Satupena
          </span>
          <span
            className={cn(
              "mt-0.5 text-[10px] font-bold tracking-[0.06em] uppercase leading-tight",
              inverted ? "text-[#c8d9ef]" : "text-ink-muted"
            )}
          >
            {subtitle}
          </span>
        </div>
      ) : null}
    </div>
  );
}
