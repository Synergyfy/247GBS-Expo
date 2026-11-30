import type { ExpoApiEvent } from "@/lib/api";

export interface PublicEvent {
  id: string;
  name: string;
  date: string;
  location: string;
  category: string;
  type: string;
  image: string;
  fullImage: string;
  description: string;
  benefits: string[];
  rating: number;
  reviews: number;
  videoUrl: string;
  organizer: string;
  price: number;
  capacity: number;
  tierId?: string;
}

interface LegacyEvent extends PublicEvent {
  type: "national" | "platform-led" | "business-led";
}

export const events: LegacyEvent[] = [];

function formatDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatEventDate(startDate?: string | null, endDate?: string | null): string {
  const start = formatDate(startDate);
  if (!start) return "Dates TBC";
  const end = formatDate(endDate);
  const month = new Intl.DateTimeFormat("en-GB", { month: "long" }).format(start);
  const year = start.getFullYear();
  const startDay = start.getDate();

  if (!end) return `${month} ${startDay}, ${year}`;
  if (end.getFullYear() !== year || end.getMonth() !== start.getMonth()) {
    const endMonth = new Intl.DateTimeFormat("en-GB", { month: "long" }).format(end);
    return `${month} ${startDay} - ${endMonth} ${end.getDate()}, ${end.getFullYear()}`;
  }
  return `${month} ${startDay}-${end.getDate()}, ${year}`;
}

export function toPublicEvent(event: ExpoApiEvent): PublicEvent {
  const price = Number(event.price);
  return {
    id: event.id,
    name: event.name,
    date: formatEventDate(event.startDate, event.endDate),
    location: event.location || "Virtual Main Hall",
    category: event.category || "Event",
    type: event.type || "general",
    image: "bg-slate-100",
    fullImage: event.fullImage || "",
    description: event.description || "",
    benefits: Array.isArray(event.benefits) ? event.benefits : [],
    rating: Number(event.rating) || 0,
    reviews: Number(event.reviews) || 0,
    videoUrl: event.videoUrl || "",
    organizer: event.organizer || "247GBS",
    price: Number.isFinite(price) ? price : 0,
    capacity: Number(event.capacity) || 0,
    tierId: event.ticketTiers?.[0]?.id,
  };
}

interface EventTypeInfo {
  title: string;
  subtitle: string;
  description: string;
  characteristics: string[];
  examples: string[];
}

export const eventTypeInfo: Record<LegacyEvent["type"], EventTypeInfo> = {
  national: {
    title: "National Digital Expo",
    subtitle: "Seasonal Flagship Events",
    description: "Platform-wide flagship digital event held per season. These digital-first events have a national reach and feature rotating host cities with a central marketing focus managed by the platform.",
    characteristics: [
      "Digital-first",
      "National reach",
      "Rotating host city",
      "Central marketing focus",
      "Managed by platform"
    ],
    examples: []
  },
  "platform-led": {
    title: "Platform-Led Events",
    subtitle: "Workshops & Demos",
    description: "Educational and promotional events organized by the platform. These sessions are integrated into the main expo and feature scheduled training-focused sessions, either free or premium.",
    characteristics: [
      "Integrated into main expo",
      "Scheduled sessions",
      "Free or premium access",
      "Training-focused"
    ],
    examples: []
  },
  "business-led": {
    title: "Business-Led Events",
    subtitle: "Exhibitor Showcases",
    description: "Events created and managed by individual merchants. These merchant-owned events feature brand-specific content, custom pricing, and are designed to generate revenue and engagement.",
    characteristics: [
      "Merchant-owned",
      "Custom pricing",
      "Brand-specific",
      "Revenue-generating"
    ],
    examples: []
  }
};

export function getEventTypeInfo(type: string): EventTypeInfo | null {
  if (type === "national" || type === "platform-led" || type === "business-led") {
    return eventTypeInfo[type];
  }

  const label = type
    .split(/[-_]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

  if (!label.trim()) return null;

  return {
    title: `${label} Events`,
    subtitle: "Platform Events",
    description: `Explore ${label.toLowerCase()} sessions published by event organizers across the 247GBS digital expo.`,
    characteristics: [],
    examples: [],
  };
}
