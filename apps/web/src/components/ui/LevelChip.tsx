import { getLevelTheme } from "@/lib/theme/levels";
import type { JlptLevel } from "@/types";

interface LevelChipProps {
  level: JlptLevel;
  size?: "sm" | "md";
  selected?: boolean;
  className?: string;
}

export function LevelChip({
  level,
  size = "sm",
  selected = true,
  className = "",
}: LevelChipProps) {
  const theme = getLevelTheme(level);
  const sizeClass =
    size === "md"
      ? "px-3.5 py-1.5 text-sm rounded-xl"
      : "px-2.5 py-0.5 text-xs rounded-full";

  return (
    <span
      className={`inline-flex items-center font-extrabold tracking-wide border-2 transition-colors ${sizeClass} ${className}`}
      style={{
        backgroundColor: selected ? theme.solidHex : theme.softBgHex,
        borderColor: selected ? "#16233B" : theme.borderHex,
        color: theme.inkHex,
      }}
    >
      {level}
    </span>
  );
}
