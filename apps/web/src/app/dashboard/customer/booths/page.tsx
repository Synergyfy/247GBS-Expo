"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search, ArrowRight, X } from "lucide-react";
import { useApiResource } from "@/lib/useApiResource";
import {
  asArray,
  boothImage,
  type BoothRecord,
  type ProductRecord,
} from "../customerApi";

export default function BoothsCatalogPage() {
  const boothsResource = useApiResource<BoothRecord[] | { booths: BoothRecord[] }>(
    "/business/booths",
    undefined,
    false,
  );
  const productsResource = useApiResource<ProductRecord[] | { products: ProductRecord[] }>(
    "/product",
    undefined,
    false,
  );
  const [selectedCategory, setSelectedCategory] = useState("All Booths");
  const [searchTerm, setSearchTerm] = useState("");

  const booths = asArray<BoothRecord>(boothsResource.data);
  const products = asArray<ProductRecord>(productsResource.data);

  const categories = useMemo(() => {
    const values = booths
      .map((booth) => booth.category || "General")
      .filter((value): value is string => typeof value === "string" && value.length > 0);
    return ["All Booths", ...Array.from(new Set(values))];
  }, [booths]);

  const filteredBooths = booths.filter((booth) => {
    const name = booth.name || "";
    const category = booth.category || "";
    const code = booth.id || "";
    const matchesCat = selectedCategory === "All Booths" || category === selectedCategory;
    const matchesSearch = [name, category, code]
      .join(" ")
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const productCountFor = (boothId: string) =>
    products.filter((product) => product.boothId === boothId).length;

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div>
        <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
          Expo Hall &amp; Exhibitor Booths
        </h1>
        <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
          Explore virtual booths, watch live product demos, and shop directly on MCOM Mall.
        </p>
      </div>

      {(boothsResource.error || productsResource.error) && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {boothsResource.error || productsResource.error}
        </div>
      )}

      <div className="flex flex-col md:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search booth name, category, or hall code..."
            className="w-full pl-8 pr-7 py-2 rounded-xl bg-white border border-slate-200/80 text-xs font-medium focus:outline-none focus:border-orange-500 shadow-2xs"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-[11px] shrink-0 transition-colors ${
                selectedCategory === cat
                  ? "bg-orange-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200/80 hover:border-orange-500 hover:text-orange-600"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {boothsResource.loading ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-8 text-center text-[11px] text-slate-500">
          Loading booths...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-5">
          {filteredBooths.map((booth) => (
            <Link
              key={booth.id}
              href={`/dashboard/customer/booths/${booth.id}`}
              className="bg-white rounded-2xl p-3.5 sm:p-4 shadow-2xs border border-slate-200/80 hover:shadow-md transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="h-36 sm:h-40 rounded-xl bg-slate-200 relative mb-3 overflow-hidden">
                  <img
                    src={boothImage(booth)}
                    alt={booth.name || "Exhibitor booth"}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider mb-1">
                  <div className="flex items-center gap-1.5 min-w-0 truncate">
                    <span className="text-orange-600 truncate">{booth.category || "Exhibitor"}</span>
                    <span className="text-slate-300">•</span>
                    <span className="text-slate-500 truncate">{booth.location || "Hall TBC"}</span>
                  </div>
                </div>

                <h3 className="font-bold text-xs sm:text-sm text-slate-900 group-hover:text-orange-600 transition-colors">
                  {booth.name || "Booth details unavailable"}
                </h3>

                <p className="text-slate-500 text-[11px] mt-1 line-clamp-2 leading-relaxed">
                  {booth.tagline || booth.description || "Booth information will appear here once published."}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-2.5 mt-3 text-[11px]">
                <span className="font-semibold text-slate-500 truncate">
                  {productCountFor(booth.id)} product{productCountFor(booth.id) === 1 ? "" : "s"}
                </span>
                <span className="text-orange-600 font-bold group-hover:underline inline-flex items-center gap-1 shrink-0">
                  <span>Visit Booth</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </Link>
          ))}
          {filteredBooths.length === 0 && !boothsResource.loading && (
            <div className="md:col-span-2 lg:col-span-3 rounded-2xl border border-slate-200/80 bg-white p-5 text-center">
              <p className="text-xs sm:text-sm font-bold text-slate-700">No booths found</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Booths will appear here once exhibitors are live.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
