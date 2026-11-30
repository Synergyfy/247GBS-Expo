import type { PlatformItem } from "@/lib/api";

export interface NewsItem {
  id: string;
  category: string;
  title: string;
  excerpt: string;
  content: string;
  date: string;
  image: string;
  trending: boolean;
  author: string;
  readTime: string;
}

export const NEWS_ITEMS: NewsItem[] = [];

type NewsRecord = PlatformItem & Record<string, unknown>;

function asText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function toNewsItem(record: NewsRecord): NewsItem {
  const createdAt = new Date(record.createdAt);
  const date = Number.isNaN(createdAt.getTime())
    ? "Recent"
    : new Intl.DateTimeFormat("en-GB", {
        month: "short",
        day: "2-digit",
        year: "numeric",
      }).format(createdAt);

  return {
    id: record.id,
    category: asText(record.category, "Platform Update"),
    title: asText(record.title, "Untitled story"),
    excerpt: asText(record.excerpt, asText(record.summary)),
    content: asText(record.content, `<p>${asText(record.excerpt)}</p>`),
    date: asText(record.date, date),
    image: asText(record.image),
    trending: record.trending === true || record.trending === "true",
    author: asText(record.author, "247GBS Newsroom"),
    readTime: asText(record.readTime, "3 min read"),
  };
}
