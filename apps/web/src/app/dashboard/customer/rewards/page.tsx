"use client";

import { useMemo, useState } from "react";
import {
  Award,
  Zap,
  CreditCard,
  TrendingUp,
  Wallet,
  ExternalLink,
  ChevronDown,
  RefreshCw,
  CheckCircle2,
  X,
} from "lucide-react";
import type { PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";
import { getStoredUser } from "@/lib/auth";
import { formatDate, recordNumber, recordText } from "../customerApi";

interface RewardItem {
  id: string;
  title: string;
  cost: string;
  points: number;
  type: string;
  icon: typeof Wallet;
  iconColor: string;
}

interface TransactionRow {
  id: string;
  date: string;
  desc: string;
  source: string;
  status: string;
  amount: string;
  isCredit: boolean;
}

export default function RewardsPage() {
  const rewardsResource = usePlatformResource<PlatformItem>("customer_reward");
  const ordersResource = useApiResource<PlatformItem[]>("/orders/my");
  const [tiersExpanded, setTiersExpanded] = useState(false);
  const [redeemTarget, setRedeemTarget] = useState<RewardItem | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const rewards = rewardsResource.data ?? [];
  const orders = ordersResource.data ?? [];

  const pointsBalance = rewards.reduce((sum, item) => sum + recordNumber(item, ["points"], 0), 0);
  const cashback = rewards.reduce((sum, item) => sum + recordNumber(item, ["cashback"], 0), 0);
  const credits = rewards.reduce((sum, item) => sum + recordNumber(item, ["credits"], 0), 0);
  const orderSpend = orders.reduce((sum, item) => {
    const raw = item.totalAmount ?? item.amount ?? 0;
    return sum + (typeof raw === "number" ? raw : Number(raw));
  }, 0);

  const redeemedIds = new Set(
    rewards
      .filter((item) => recordText(item, ["recordType"], "") === "redemption")
      .map((item) => recordText(item, ["rewardId"], "")),
  );

  const availableRewards = useMemo<RewardItem[]>(
    () =>
      rewards
        .filter((item) => recordText(item, ["recordType"], "") === "catalog")
        .map((item, index) => {
          const points = recordNumber(item, ["points", "cost"], 0);
          const icons = [Wallet, Award, Zap];
          return {
            id: item.id,
            title: recordText(item, ["title", "name"], "Reward"),
            cost: `${points.toLocaleString()} pts`,
            points,
            type: recordText(item, ["rewardType", "category"], "Voucher"),
            icon: icons[index % icons.length],
            iconColor: ["text-orange-600", "text-purple-600", "text-blue-600"][index % 3],
          };
        }),
    [rewards],
  );

  const transactions = useMemo<TransactionRow[]>(() => {
    const rewardRows = rewards
      .filter((item) => recordText(item, ["recordType"], "") !== "catalog")
      .map((item) => {
        const points = recordNumber(item, ["points"], 0);
        return {
          id: item.id,
          date: formatDate(item.createdAt),
          desc: recordText(item, ["description", "title"], "Reward activity"),
          source: recordText(item, ["source"], "MCOM Rewards"),
          status: item.status || "ACTIVE",
          amount: `${points > 0 ? "+" : ""}${points} pts`,
          isCredit: points >= 0,
        } satisfies TransactionRow;
      });
    const orderRows = orders.map((item) => {
      const raw = item.totalAmount ?? item.amount ?? 0;
      const amount = typeof raw === "number" ? raw : Number(raw) || 0;
      return {
        id: item.id,
        date: formatDate(item.createdAt),
        desc: recordText(item, ["description", "eventName"], "Order"),
        source: "Expo Orders",
        status: item.status || "PENDING",
        amount: `£${amount.toFixed(2)}`,
        isCredit: false,
      } satisfies TransactionRow;
    });
    return [...orderRows, ...rewardRows];
  }, [rewards, orders]);

  const tier =
    pointsBalance >= 5000
      ? "Platinum VIP"
      : pointsBalance >= 1000
        ? "Gold Tier"
        : "Silver Tier";

  const summaryStats = [
    {
      label: "Wallet Spend",
      value: `£${orderSpend.toFixed(2)}`,
      sub: `${orders.length} persisted order${orders.length === 1 ? "" : "s"}`,
      icon: Wallet,
      iconColor: "text-orange-600",
    },
    {
      label: "MCOM Points",
      value: `${pointsBalance.toLocaleString()} pts`,
      sub: `${rewards.length} reward record${rewards.length === 1 ? "" : "s"}`,
      icon: Award,
      iconColor: "text-purple-600",
    },
    {
      label: "MCOM Cashback",
      value: `£${cashback.toFixed(2)}`,
      sub: "From reward ledger",
      icon: TrendingUp,
      iconColor: "text-emerald-600",
    },
    {
      label: "Upgrade Credits",
      value: String(credits),
      sub: "From reward ledger",
      icon: Zap,
      iconColor: "text-blue-600",
    },
  ];

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const handleConfirmRedeem = async () => {
    if (!redeemTarget) return;
    if (pointsBalance < redeemTarget.points) return;
    setIsSaving(true);
    setActionError(null);
    try {
      const user = getStoredUser();
      await rewardsResource.create({
        recordType: "redemption",
        rewardId: redeemTarget.id,
        title: redeemTarget.title,
        points: -redeemTarget.points,
        description: `Redeemed ${redeemTarget.title}`,
        source: user?.email || "Customer",
        redeemedAt: new Date().toISOString(),
      });
      showToast(`Redeemed ${redeemTarget.title}.`);
      setRedeemTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Unable to redeem reward");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5">
        <div>
          <h1 className="text-sm sm:text-base lg:text-lg font-extrabold text-slate-900 tracking-tight uppercase">
            MCOM Rewards &amp; Wallet
          </h1>
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium">
            Points, vouchers, and cashback synced from your MCOM Rewards account.
          </p>
        </div>
        <a
          href={process.env.NEXT_PUBLIC_MCOM_REWARDS_URL || "https://mcomreward.centralhubsolution.com"}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-900 text-white rounded-xl text-[11px] font-bold hover:bg-orange-600 transition-colors w-fit shrink-0"
        >
          <RefreshCw className="w-3 h-3 text-orange-400 shrink-0" />
          <span>Open MCOM Rewards Portal</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      </div>

      {(rewardsResource.error || ordersResource.error || actionError) && (
        <div className="rounded-xl border border-red-100 bg-white px-3.5 py-2.5 text-[11px] font-semibold text-red-600">
          {actionError || rewardsResource.error || ordersResource.error}
        </div>
      )}

      <div className="flex lg:grid lg:grid-cols-4 gap-2.5 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
        {summaryStats.map((stat) => {
          const IconComponent = stat.icon;
          return (
            <div
              key={stat.label}
              className="w-[42%] min-w-[144px] sm:w-[190px] lg:w-auto shrink-0 snap-start bg-white p-3 sm:p-4 rounded-2xl border border-slate-200/80 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-1.5 mb-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">
                  {stat.label}
                </span>
                <IconComponent className={`w-3.5 h-3.5 ${stat.iconColor} shrink-0`} />
              </div>
              <div className="text-base sm:text-lg lg:text-xl font-extrabold text-slate-900 leading-none">
                {stat.value}
              </div>
              <p className="text-[10px] font-medium text-slate-400 mt-1 truncate">{stat.sub}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pb-2 border-b border-slate-100">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">
                Redeem Reward Points
              </h3>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold whitespace-nowrap shrink-0">
                {pointsBalance.toLocaleString()} pts available
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Convert loyalty balance into Expo passes or MCOM Mall vouchers.
            </p>
          </div>
        </div>

        {rewardsResource.loading ? (
          <p className="py-5 text-center text-[11px] text-slate-500">Loading rewards...</p>
        ) : availableRewards.length === 0 ? (
          <p className="py-5 text-center text-[11px] text-slate-500">No rewards available</p>
        ) : (
          <div className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
            {availableRewards.map((reward) => {
              const IconComponent = reward.icon;
              return (
                <div
                  key={reward.id}
                  className="w-[68%] min-w-[195px] sm:w-auto shrink-0 snap-start border border-slate-200/70 rounded-xl p-3.5 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-orange-600">
                        {reward.type}
                      </span>
                      <IconComponent className={`w-3.5 h-3.5 ${reward.iconColor} shrink-0`} />
                    </div>
                    <h4 className="font-bold text-slate-900 text-xs sm:text-sm">{reward.title}</h4>
                    <p className="text-[11px] text-slate-500 font-semibold mt-0.5">{reward.cost}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setRedeemTarget(reward)}
                    disabled={redeemedIds.has(reward.id)}
                    className={`w-full py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                      redeemedIds.has(reward.id)
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
                        : "bg-slate-900 text-white hover:bg-orange-600"
                    }`}
                  >
                    {redeemedIds.has(reward.id) ? "Redeemed" : "Redeem Points"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <button
          type="button"
          onClick={() => setTiersExpanded((prev) => !prev)}
          className="w-full p-3.5 sm:p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-50/60 transition-colors"
          aria-expanded={tiersExpanded}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">
                MCOM Tier Status &amp; Ways to Earn
              </h3>
              <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider whitespace-nowrap shrink-0">
                {tier}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">
              Current balance: {pointsBalance.toLocaleString()} points
            </p>
          </div>
          <ChevronDown
            className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${
              tiersExpanded ? "rotate-180 text-orange-600" : ""
            }`}
          />
        </button>

        {tiersExpanded && (
          <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-2.5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                Ways to Earn MCOM Points
              </p>
              <div className="divide-y divide-slate-100">
                {[
                  { action: "Attend a Live Expo Event", points: "+50 PTS" },
                  { action: "Purchase on MCOM Mall", points: "10 PTS / £1" },
                  { action: "Submit Session Feedback", points: "+20 PTS" },
                  { action: "Refer a Visitor or Exhibitor", points: "+100 PTS" },
                ].map((way) => (
                  <div key={way.action} className="py-1.5 flex items-center justify-between">
                    <span className="text-slate-700 font-medium">{way.action}</span>
                    <span className="font-bold text-orange-600 whitespace-nowrap shrink-0">{way.points}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                MCOM Membership Tiers
              </p>
              <div className="divide-y divide-slate-100">
                {[
                  { name: "Silver Tier", req: "0 – 999 PTS", perk: "1.0x Base Multiplier" },
                  { name: "Gold Tier", req: "1,000+ PTS", perk: "1.5x Multiplier + Early Access" },
                  { name: "Platinum VIP", req: "5,000+ PTS", perk: "2.0x Multiplier + Lounge Pass" },
                ].map((item) => (
                  <div key={item.name} className="py-1.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-slate-900 block">{item.name}</span>
                      <span className="text-[11px] text-slate-500">{item.perk}</span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap shrink-0">{item.req}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-3.5 sm:p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-xs sm:text-sm text-slate-900 uppercase tracking-tight">
            MCOM Orders &amp; Wallet Activity
          </h3>
          <span className="text-[11px] font-bold text-slate-400 whitespace-nowrap shrink-0">
            {transactions.length === 0 ? "No records" : `Showing ${transactions.length} records`}
          </span>
        </div>

        {transactions.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard className="w-7 h-7 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No wallet activity</p>
            <p className="text-xs text-slate-500 mt-1">
              Orders and wallet activity will appear here when available.
            </p>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/80 border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Description &amp; Reference</th>
                    <th className="px-5 py-3">Source</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="px-5 py-3.5 text-slate-500 font-medium whitespace-nowrap">{tx.date}</td>
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900">{tx.desc}</div>
                        <div className="text-[10px] text-slate-400 font-mono">REF: {tx.id}</div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 font-semibold">{tx.source}</td>
                      <td className="px-5 py-3.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 whitespace-nowrap shrink-0">
                          {tx.status}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-3.5 font-extrabold text-right ${
                          tx.isCredit ? "text-emerald-600" : "text-slate-900"
                        }`}
                      >
                        {tx.amount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden divide-y divide-slate-100">
              {transactions.map((tx) => (
                <div key={tx.id} className="p-3.5 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold text-xs text-slate-900 leading-snug">{tx.desc}</p>
                    <span className={`font-extrabold text-xs shrink-0 ${tx.isCredit ? "text-emerald-600" : "text-slate-900"}`}>
                      {tx.amount}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-orange-600">{tx.source}</span>
                      <span className="text-slate-300">•</span>
                      <span>{tx.date}</span>
                    </div>
                    <span className="text-[10px] font-bold uppercase text-emerald-600">{tx.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {toastMsg && (
        <div className="fixed top-6 right-4 sm:right-8 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold flex items-center gap-2 max-w-sm">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {redeemTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-900">
                Confirm Redemption
              </h3>
              <button
                type="button"
                onClick={() => setRedeemTarget(null)}
                className="w-7 h-7 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-xs text-slate-600 leading-relaxed">
                Redeem <strong className="text-slate-900">{redeemTarget.title}</strong> for{" "}
                <strong className="text-orange-600">{redeemTarget.cost}</strong> from your MCOM Reward balance ({pointsBalance.toLocaleString()} pts available)?
              </p>
              {pointsBalance < redeemTarget.points && (
                <p className="text-[11px] font-bold text-red-600">
                  You need {(redeemTarget.points - pointsBalance).toLocaleString()} more points to redeem this reward.
                </p>
              )}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRedeemTarget(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void handleConfirmRedeem()}
                  disabled={pointsBalance < redeemTarget.points || isSaving}
                  className="px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 disabled:opacity-40"
                >
                  {isSaving ? "Saving..." : "Redeem"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
