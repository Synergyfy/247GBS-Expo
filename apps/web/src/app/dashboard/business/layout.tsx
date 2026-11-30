"use client";

import { useState } from "react";
import BusinessSidebar from "../../component/BusinessSidebar";
import BusinessMobileNav from "../../component/BusinessMobileNav";
import DashboardHeader from "../../component/DashboardHeader";
import { getStoredUser } from "@/lib/auth";
import { useRequireAuth } from "@/lib/useRequireAuth";

export default function BusinessLayout({ children }: { children: React.ReactNode }) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const ready = useRequireAuth(["business"]);
  const storedUser = ready ? getStoredUser() : null;
  const user = storedUser
    ? {
        name: storedUser.name,
        role: "Business Account",
        email: storedUser.email,
        initials: storedUser.name
          .split(" ")
          .map((part) => part[0])
          .join("")
          .slice(0, 2)
          .toUpperCase() || "EX",
      }
    : { name: "Exhibitor", role: "Business Account", email: "", initials: "EX" };

  if (!ready) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center text-xs font-bold uppercase tracking-widest text-slate-500">Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex font-sans text-slate-900 overflow-x-clip max-w-full relative">
      {/* Desktop Expandable Sidebar */}
      <BusinessSidebar isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

      {/* Main Content Area (No mobile left margin, responsive padding) */}
      <main
        className={`flex-1 min-w-0 w-full max-w-full overflow-x-clip transition-all duration-300 ml-0 ${
          isSidebarOpen ? "lg:ml-64" : "lg:ml-20"
        }`}
      >
        <DashboardHeader
          user={user}
          searchPlaceholder="Search MCOM products, events, or messages..."
          dashboardType="business"
        />

        <div className="p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 w-full max-w-full overflow-x-clip">{children}</div>
      </main>

      {/* Mobile Persistent Bottom Nav + Slide-Up Drawer */}
      <BusinessMobileNav />
    </div>
  );
}
