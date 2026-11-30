"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
    { label: "CHS Business Profile", href: "/dashboard/business/settings" },
    { label: "Team & Permissions", href: "/dashboard/business/settings/team" },
    { label: "MCOM & CHS Integrations", href: "/dashboard/business/settings/integrations" },
    { label: "Security & Audit Logs", href: "/dashboard/business/settings/audits" },
];

export default function SettingsTabs() {
    const pathname = usePathname();

    return (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
            {TABS.map((tab) => {
                const active = pathname === tab.href;
                return (
                    <Link
                        key={tab.href}
                        href={tab.href}
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold uppercase tracking-wider whitespace-nowrap shrink-0 transition-all ${
                            active
                                ? "bg-slate-900 text-white"
                                : "bg-white border border-slate-200 text-slate-600 hover:border-orange-500"
                        }`}
                    >
                        {tab.label}
                    </Link>
                );
            })}
        </div>
    );
}
