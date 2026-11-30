"use client";

import React, { useEffect, useState } from "react";
import CustomerSidebar from "../../component/CustomerSidebar";
import CustomerMobileNav from "../../component/CustomerMobileNav";
import DashboardHeader from "../../component/DashboardHeader";
import { getStoredUser } from "@/lib/auth";
import { useRequireAuth } from "@/lib/useRequireAuth";
import { initialsOf } from "./customerApi";

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  const ready = useRequireAuth(["customer"]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [user, setUser] = useState({
    name: "Guest",
    role: "customer",
    email: "",
    initials: "—",
  });

  useEffect(() => {
    if (!ready) return;
    const stored = getStoredUser();
    if (!stored) return;
    setUser({
      name: stored.name || "Guest",
      role: stored.role,
      email: stored.email || "",
      initials: initialsOf(stored.name),
    });
  }, [ready]);

  if (!ready) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xs">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-orange-600" />
          <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Verifying visitor session
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 font-sans flex text-slate-900 relative overflow-x-clip max-w-full">
      <CustomerSidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} user={user} />

      <main
        className={`flex-1 min-w-0 w-full max-w-full overflow-x-clip transition-all duration-300 ml-0 ${
          sidebarOpen ? "lg:ml-64" : "lg:ml-20"
        }`}
      >
        <div className="sticky top-0 z-30">
          <DashboardHeader
            user={user}
            searchPlaceholder="Search booths, events, or MCOM rewards..."
            dashboardType="customer"
          />
        </div>

        <div className="p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 w-full max-w-full overflow-x-clip">{children}</div>
      </main>

      <CustomerMobileNav user={user} />
    </div>
  );
}
