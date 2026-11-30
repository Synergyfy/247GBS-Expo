import type { PlatformItem } from "@/lib/api";

export interface TickerEvent {
  id: string;
  season: string;
  dates: string;
  event: string;
  color: string;
  isActive: boolean;
}

type TickerRecord = PlatformItem & Record<string, unknown>;

export function toTickerEvent(record: TickerRecord): TickerEvent {
  return {
    id: record.id,
    season: typeof record.season === "string" ? record.season : "EXPO",
    dates: typeof record.dates === "string" ? record.dates : "Dates TBC",
    event: typeof record.event === "string" ? record.event : "Live at 247GBS",
    color: typeof record.color === "string" ? record.color : "orange",
    isActive: record.isActive !== false && record.isActive !== "false",
  };
}
