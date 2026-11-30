import type { PlatformItem } from "@/lib/api";

export interface PassPlan {
    id: string;
    name: string;
    price: number;
    description: string;
    features: string[];
    popular: boolean;
    type: 'visitor' | 'business';
}

export const PASS_PLANS: PassPlan[] = [];

type PassPlanRecord = PlatformItem & Record<string, unknown>;

export function toPassPlan(record: PassPlanRecord): PassPlan {
  const price = Number(record.price);
  const features = Array.isArray(record.features)
    ? record.features.filter((feature): feature is string => typeof feature === "string")
    : [];

  return {
    id: record.id,
    name: typeof record.name === "string" ? record.name : "Season Access Pass",
    price: Number.isFinite(price) ? price : 0,
    description: typeof record.description === "string" ? record.description : "",
    features,
    popular: record.popular === true || record.popular === "true",
    type: record.type === "business" ? "business" : "visitor",
  };
}
