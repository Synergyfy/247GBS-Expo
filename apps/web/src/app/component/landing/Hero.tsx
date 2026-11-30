"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowRight, Users, Briefcase, Activity, Calendar } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { formatEventDate } from "@/data/events";
import type { ExpoApiEvent } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";

const COLORS = [
  {
    badge: "bg-emerald-600/30 border-emerald-500/50 text-emerald-300",
    headline: "text-emerald-300",
    storyline: "text-emerald-200",
    accentIcon: "bg-emerald-600/20 text-emerald-500",
    cta: "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/30",
    gradient: "from-emerald-500/20 via-slate-900/40 to-slate-900/60",
  },
  {
    badge: "bg-amber-600/30 border-amber-500/50 text-amber-300",
    headline: "text-amber-300",
    storyline: "text-amber-200",
    accentIcon: "bg-amber-600/20 text-amber-500",
    cta: "bg-amber-600 hover:bg-amber-700 shadow-amber-600/30",
    gradient: "from-amber-500/20 via-slate-900/40 to-slate-900/60",
  },
  {
    badge: "bg-orange-600/30 border-orange-500/50 text-orange-300",
    headline: "text-orange-300",
    storyline: "text-orange-200",
    accentIcon: "bg-orange-600/20 text-orange-500",
    cta: "bg-orange-600 hover:bg-orange-700 shadow-orange-600/30",
    gradient: "from-orange-500/20 via-slate-900/40 to-slate-900/60",
  },
  {
    badge: "bg-cyan-600/30 border-cyan-500/50 text-cyan-300",
    headline: "text-cyan-300",
    storyline: "text-cyan-200",
    accentIcon: "bg-cyan-600/20 text-cyan-500",
    cta: "bg-cyan-600 hover:bg-cyan-700 shadow-cyan-600/30",
    gradient: "from-cyan-500/20 via-slate-900/40 to-slate-900/60",
  },
];

export default function Hero() {
  const [currentSlide, setCurrentSlide] = useState(0);
  const { data, loading, error } = useApiResource<ExpoApiEvent[]>("/event", undefined, false);

  const publishedEvents = (data || [])
    .filter(event => event.status === "PUBLISHED" || event.status === "ACTIVE")
    .sort((a, b) => new Date(a.startDate || "").getTime() - new Date(b.startDate || "").getTime());

  const slides = publishedEvents.slice(0, 4).map((event, index) => ({
    season: event.category || "EXPO",
    image: event.fullImage || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=2000&auto=format&fit=crop",
    headline: event.name,
    storyline: event.description || `Join ${event.name} at ${event.location || "the 247GBS digital expo"}.`,
    dates: formatEventDate(event.startDate, event.endDate),
    href: `/tickets?season=${event.id}`,
    colors: COLORS[index % COLORS.length],
  }));

  if (slides.length === 0) {
    slides.push({
      season: "247GBS",
      image: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=2000&auto=format&fit=crop",
      headline: "Digital Expo",
      storyline: "Discover live events, exhibitor booths, and partner sessions across the platform.",
      dates: "Dates TBC",
      href: "/tickets",
      colors: COLORS[0],
    });
  }

  const currentData = slides[currentSlide % slides.length];
  const eventTypes = new Set(publishedEvents.map(event => event.type).filter(Boolean)).size;
  const ticketTiers = publishedEvents.reduce((sum, event) => sum + (event.ticketTiers?.length || 0), 0);

  useEffect(() => {
    if (slides.length < 2) return;
    const timer = setInterval(() => {
      setCurrentSlide(prev => (prev + 1) % slides.length);
    }, 10000);
    return () => clearInterval(timer);
  }, [slides.length]);

  return (
    <section className="relative min-h-[82dvh] sm:min-h-screen flex flex-col justify-center items-center overflow-hidden bg-slate-950 text-white">
      <div className="absolute inset-0 z-0">
        <AnimatePresence initial={false}>
          <motion.img
            key={currentSlide}
            src={currentData.image}
            alt={`${currentData.season} Exhibition Backdrop`}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 0.7, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 2.5, ease: "easeInOut" }}
            className="absolute inset-0 w-full h-full object-cover"
          />
        </AnimatePresence>
        <motion.div
          key={`overlay-${currentSlide}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1.5 }}
          className={`absolute inset-0 bg-gradient-to-br ${currentData.colors.gradient}`}
        />
      </div>

      <div className="container relative z-10 px-3 sm:px-6 pt-20 sm:pt-28 md:pt-36 pb-4 sm:pb-12 md:pb-20 flex justify-center">
        <div className="max-w-4xl w-full bg-slate-950/70 backdrop-blur-md p-4 sm:p-6 md:p-10 rounded-2xl sm:rounded-3xl md:rounded-[40px] shadow-2xl border border-white/10 text-center">
          <motion.div
            key={`badge-${currentSlide}`}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.5 }}
            className={`inline-flex items-center gap-1.5 px-3 py-1 sm:px-4 sm:py-1.5 border rounded-full text-[11px] sm:text-xs md:text-sm font-bold tracking-wider mb-2 sm:mb-3 whitespace-nowrap shrink-0 ${currentData.colors.badge}`}
          >
            <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>{currentData.season} — {currentData.dates}</span>
          </motion.div>

          <motion.h1
            key={`headline-${currentSlide}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.6, delay: 0.05 }}
            className={`text-3xl sm:text-5xl md:text-7xl font-black tracking-tight leading-[1.1] mb-1 sm:mb-3 ${currentData.colors.headline}`}
          >
            {currentData.headline}
          </motion.h1>

          <motion.p
            key={`story-${currentSlide}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className={`text-sm sm:text-lg md:text-2xl font-bold mb-2 sm:mb-4 max-w-2xl mx-auto leading-snug line-clamp-2 ${currentData.colors.storyline}`}
          >
            {currentData.storyline}
          </motion.p>

          <motion.p
            key={`subheading-${currentSlide}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="text-xs sm:text-sm md:text-base text-slate-300 mb-3 sm:mb-6 max-w-xl mx-auto leading-relaxed hidden sm:block"
          >
            Exhibit your brand, earn rewards, and connect with buyers across the 247GBS digital expo.
          </motion.p>

          {error && (
            <p className="text-xs font-bold text-red-300 mb-3">Unable to load live event data: {error}</p>
          )}
          {loading && (
            <p className="text-xs font-bold text-slate-300 mb-3">Loading live events...</p>
          )}

          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="grid grid-cols-3 gap-1.5 sm:gap-4 mb-4 sm:mb-6 md:mb-8 pt-3 sm:pt-4 border-t border-white/10"
          >
            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-3 text-center sm:text-left">
              <div className={`w-7 h-7 sm:w-10 sm:h-10 rounded-full flex items-center justify-center shrink-0 ${currentData.colors.accentIcon}`}>
                <Users className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="font-extrabold text-white text-xs sm:text-base leading-tight">
                  {publishedEvents.length}
                </p>
                <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-wider whitespace-nowrap shrink-0">Events</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-3 text-center sm:text-left">
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-blue-600/20 flex items-center justify-center text-blue-400 shrink-0">
                <Briefcase className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="font-extrabold text-white text-xs sm:text-base leading-tight">
                  {eventTypes}
                </p>
                <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-wider whitespace-nowrap shrink-0">Types</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center sm:justify-start gap-1 sm:gap-3 text-center sm:text-left">
              <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-full bg-green-600/20 flex items-center justify-center text-green-400 shrink-0">
                <Activity className="w-3.5 h-3.5 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="font-extrabold text-white text-xs sm:text-base leading-tight">
                  {ticketTiers}
                </p>
                <p className="text-[9px] sm:text-[10px] text-slate-400 font-bold uppercase tracking-wider whitespace-nowrap shrink-0">Tiers</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            key={`cta-${currentSlide}`}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.6, delay: 0.25 }}
            className="grid grid-cols-2 sm:flex sm:flex-row items-center justify-center gap-2 sm:gap-4"
          >
            <Link
              href={currentData.href}
              className={`w-full sm:w-auto px-3 sm:px-8 py-2.5 sm:py-3.5 text-white rounded-xl sm:rounded-full font-bold text-xs sm:text-base transition-all flex items-center justify-center gap-1.5 shadow-lg active:scale-95 ${currentData.colors.cta}`}
            >
              <span>Get Tickets</span> <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </Link>
            <Link
              href="/exhibit"
              className="w-full sm:w-auto px-3 sm:px-8 py-2.5 sm:py-3.5 bg-white/10 hover:bg-white hover:text-slate-900 border border-white/20 text-white rounded-xl sm:rounded-full font-bold text-xs sm:text-base transition-all flex items-center justify-center gap-1.5 active:scale-95"
            >
              <span>Exhibit</span>
            </Link>
          </motion.div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-24 sm:h-36 bg-gradient-to-t from-slate-900 via-slate-900/60 to-transparent pointer-events-none" />
    </section>
  );
}
