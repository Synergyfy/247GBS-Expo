"use client";

import { useState, useEffect, Suspense, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check, Ticket, ArrowRight, Sparkles,
  CreditCard, ShieldCheck, Zap,
  QrCode, ArrowLeft, Loader2, Calendar, MapPin, Plus, Minus, X, Search, Filter, Info, ExternalLink, ChevronDown, ChevronUp
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import Navbar from "@/app/component/landing/Navbar";
import Footer from "@/app/component/landing/Footer";
import Modal from "@/app/component/Modal";
import Tooltip from "@/app/component/Tooltip";
import { toPublicEvent, type PublicEvent } from "@/data/events";
import { toPassPlan } from "@/data/passes";
import { getStoredToken, getStoredUser, clearStoredUser, type ExpoUser } from "@/lib/auth";
import { ordersApi, type ExpoApiEvent, type PlatformItem } from "@/lib/api";
import { useApiResource } from "@/lib/useApiResource";
import { usePlatformResource } from "@/lib/usePlatformResource";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || ""
);

const CART_STORAGE_KEY = "expo_checkout_cart_v2";
const BOOKING_FEE = 1.5;

type PassRecord = PlatformItem & Record<string, unknown>;
type InviteRecord = PlatformItem & Record<string, unknown>;

interface SalesInviteLink {
  id: string;
  code: string;
  title: string;
  template: string;
  discountPercent: number;
  isComplimentary: boolean;
  allocated: string;
  revenue: string;
  status: string;
}

function toInvite(record: InviteRecord): SalesInviteLink {
  const discountPercent = Number(record.discountPercent);
  return {
    id: record.id,
    code: typeof record.code === "string" ? record.code : record.key || "",
    title: typeof record.title === "string" ? record.title : "Partner Invite",
    template: typeof record.template === "string" ? record.template : "",
    discountPercent: Number.isFinite(discountPercent) ? discountPercent : 0,
    isComplimentary:
      record.isComplimentary === true ||
      record.isComplimentary === "true" ||
      discountPercent >= 100,
    allocated: "",
    revenue: "",
    status: record.status,
  };
}

function readStoredCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(CART_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const STEPS = ["Events", "Review", "Payment", "Passport"];

interface CartItem {
  id: string;
  name: string;
  price: number;
  type: 'pass' | 'ticket' | 'product';
  quantity: number;
  eventId?: string;
  tierId?: string;
}

type CartItemInput = Pick<CartItem, "id" | "name" | "price"> & { tierId?: string };

function StripeCardForm({
  amount,
  disabled,
  onSuccess,
  onError,
}: {
  amount: number;
  disabled?: boolean;
  onSuccess: (paymentIntentId: string) => void;
  onError: (msg: string) => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [isReady, setIsReady] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements || disabled) return;

    setSubmitting(true);
    onError("");

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

      if (error) {
        onError(error.message || "Payment authorization failed");
        setSubmitting(false);
      } else if (paymentIntent && paymentIntent.status === "succeeded") {
        onSuccess(paymentIntent.id);
      } else {
        onError("Payment status: " + (paymentIntent?.status || "pending"));
        setSubmitting(false);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : "An unexpected error occurred during payment.");
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="relative min-h-[160px] flex flex-col justify-center">
        {!isReady && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/90 z-10 py-6">
            <Loader2 className="w-6 h-6 text-orange-500 animate-spin mb-2" />
            <p className="text-slate-500 font-medium text-xs">Loading secure Stripe elements...</p>
          </div>
        )}
        <PaymentElement onReady={() => setIsReady(true)} />
      </div>

      <button
        type="submit"
        disabled={!stripe || submitting || !isReady || disabled}
        className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-bold rounded-full text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Authorizing payment...</span>
          </>
        ) : (
          <>
            <CreditCard className="w-4 h-4" />
            <span>Pay £{amount.toFixed(2)} with Stripe</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </>
        )}
      </button>
    </form>
  );
}

function TicketsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hasPreselectedEvents = searchParams.get('season') || searchParams.get('selectedEvents');
  const stepParam = searchParams.get('step');

  const { data: apiEvents, error: eventsError, loading: eventsLoading } =
    useApiResource<ExpoApiEvent[]>("/event", undefined, false);
  const { data: passRecords, error: passesError } =
    usePlatformResource<PassRecord>("pass_plan", { isPublic: true });
  const { data: inviteRecords, error: invitesError } =
    useApiResource<InviteRecord[]>("/platform/public/sales_invite_link", undefined, false);

  const eventItems = (apiEvents || [])
    .filter(event => event.status === "PUBLISHED" || event.status === "ACTIVE")
    .map(toPublicEvent);
  const invites = (inviteRecords || []).map(toInvite);
  const passes = (passRecords || []).map(toPassPlan).filter(pass => pass.type === "visitor");

  const [currentUser, setCurrentUser] = useState<ExpoUser | null>(() =>
    typeof window !== "undefined" && getStoredToken() ? getStoredUser() : null
  );

  const [step, setStep] = useState(stepParam ? parseInt(stepParam, 10) : (hasPreselectedEvents ? 1 : 0));
  const [loading, setLoading] = useState(false);

  const CHS_BASE_URL =
    process.env.NEXT_PUBLIC_CHS_URL || "https://centralhubsolution.com";

  const [enteredToken, setEnteredToken] = useState("");
  const [isTokenValidated, setIsTokenValidated] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [showPassModal, setShowPassModal] = useState(() => searchParams.get("pass") === "true");
  const [isCartExpanded, setIsCartExpanded] = useState(true);
  const [appliedInvite, setAppliedInvite] = useState<SalesInviteLink | null>(null);
  const [inviteDismissed, setInviteDismissed] = useState(false);

  const urlInviteCode = searchParams.get("invite")?.trim().toLowerCase() || "";
  const urlInvite = !inviteDismissed && urlInviteCode
    ? invites.find(invite => invite.code.toLowerCase() === urlInviteCode)
    : null;
  const activeInvite = appliedInvite || urlInvite;
  const activeInviteError = inviteError || (!inviteDismissed && urlInviteCode && !urlInvite
    ? "Invite link not found or no longer active"
    : null);
  const activeTokenValidated = isTokenValidated || !!urlInvite?.isComplimentary;

  const [selectedEvents, setSelectedEvents] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [eventType, setEventType] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const EVENTS_PER_PAGE = 6;
  const [selectedEventInfo, setSelectedEventInfo] = useState<PublicEvent | null>(null);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(readStoredCart);
  const [paymentType, setPaymentType] = useState<"card" | "wallet">("card");
  const [gatewayProvider, setGatewayProvider] = useState<"stripe" | "paypal">("stripe");
  const [agreedToTerms, setAgreedToTerms] = useState(true);

  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [paymentVerified, setPaymentVerified] = useState(false);
  const [verifiedDetails, setVerifiedDetails] = useState<Record<string, unknown> | null>(null);
  const [transactionRef, setTransactionRef] = useState<string>("");
  const confirmationAttemptedRef = useRef(false);
  const preselectedRef = useRef("");

  useEffect(() => {
    const user = getStoredUser();
    if ((!user || !getStoredToken()) && stepParam && parseInt(stepParam, 10) >= 2) {
      router.replace("/login?redirect=/tickets");
    }
  }, [router, stepParam]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (cart.length > 0) {
      window.sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    }
  }, [cart]);

  // Reset scroll position to top whenever navigating between steps
  useEffect(() => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [step]);

  useEffect(() => {
    const seasonId = searchParams.get('season');
    const multiEvents = searchParams.get('selectedEvents');
    const quantities = searchParams.get('quantities');
    const key = `${seasonId || ''}|${multiEvents || ''}|${quantities || ''}`;

    if (!seasonId && !multiEvents) return;
    if (eventItems.length === 0 || preselectedRef.current === key) return;
    preselectedRef.current = key;

    queueMicrotask(() => {
      if (seasonId) {
        const event = eventItems.find(e => e.id === seasonId);
        if (event) {
          setSelectedEvents([event.id]);
          setCart(prev => {
            if (prev.find(i => i.id === 'standard' && i.eventId === event.id)) return prev;
            return [...prev, {
              id: 'standard',
              name: event.name,
              price: event.price,
              tierId: event.tierId,
              type: 'ticket',
              quantity: 1,
              eventId: event.id
            }];
          });
        }
      } else if (multiEvents) {
        const eventIds = multiEvents.split(',');
        const qts = quantities ? quantities.split(',').map(Number) : [];

        const newSelected: string[] = [];
        const newCartItems: CartItem[] = [];

        eventIds.forEach((id, index) => {
          const event = eventItems.find(e => e.id === id);
          if (event) {
            newSelected.push(id);
            newCartItems.push({
              id: 'standard',
              name: event.name,
              price: event.price,
              tierId: event.tierId,
              type: 'ticket',
              quantity: qts[index] || 1,
              eventId: event.id
            });
          }
        });

        if (newSelected.length > 0) {
          setSelectedEvents(newSelected);
          setCart(prev => {
            const filtered = prev.filter(item => item.type !== 'ticket');
            return [...filtered, ...newCartItems];
          });
        }
      }
    });
  }, [searchParams, eventItems]);

  const toggleEvent = (id: string) => {
    const isSelected = selectedEvents.includes(id);
    const eventObj = eventItems.find(e => e.id === id);
    if (isSelected) {
      setSelectedEvents(prev => prev.filter(e => e !== id));
      removeFromCart("standard", id);
    } else if (eventObj) {
      setSelectedEvents(prev => [...prev, id]);
      addToCart({ id: "standard", name: eventObj.name, price: eventObj.price, tierId: eventObj.tierId }, 'ticket', id);
    }
  };

  const addToCart = (item: CartItemInput, type: 'pass' | 'ticket' | 'product', eventId?: string) => {
    setCart(prev => {
      if (type === 'pass') {
        const otherItems = prev.filter(i => i.type !== 'pass');
        return [...otherItems, { id: item.id, name: item.name, price: item.price, tierId: item.tierId, type, quantity: 1 }];
      }

      const existing = prev.find(i => i.id === item.id && (type !== 'ticket' || i.eventId === eventId));
      if (existing) {
        return prev.map(i => (i.id === item.id && i.eventId === eventId) ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prev, {
        id: item.id,
        name: item.name,
        price: item.price,
        type,
        quantity: 1,
        tierId: item.tierId,
        eventId: type === 'ticket' ? eventId : undefined
      }];
    });
  };

  const removeFromCart = (id: string, eventId?: string) => {
    setCart(prev => prev.filter(i => !(i.id === id && i.eventId === eventId)));
  };

  const updateQuantity = (id: string, delta: number, eventId?: string) => {
    setCart(prev => prev.map(i => {
      if (i.id === id && i.eventId === eventId) {
        return { ...i, quantity: Math.max(1, i.quantity + delta) };
      }
      return i;
    }));
  };

  const hasPassInCart = cart.some(i => i.type === 'pass');
  const needsPassFee = !activeTokenValidated && !hasPassInCart;
  const passFee = needsPassFee ? (passes[0]?.price ?? 0) : 0;

  const itemsTotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const subtotal = Math.max(0, itemsTotal);
  const inviteDiscountAmount = activeInvite
    ? Math.round(subtotal * (activeInvite.discountPercent / 100) * 100) / 100
    : 0;
  const totalBookingFee =
    activeInvite?.isComplimentary
      ? 0
      : cart.length > 0 || needsPassFee
      ? BOOKING_FEE
      : 0;
  const finalPrice = Math.max(0, subtotal - inviteDiscountAmount + totalBookingFee + passFee);

  const confirmBooking = useCallback(
    async (gateway: "stripe" | "paypal", reference: string, amount: number, details: Record<string, unknown>) => {
      if (confirmationAttemptedRef.current) return true;
      const ticketItems = cart.filter(item => item.type === "ticket");
      if (ticketItems.length === 0) {
        setPaymentError("Select at least one event before payment");
        return false;
      }

      confirmationAttemptedRef.current = true;
      setLoading(true);
      setPaymentError(null);
      try {
        const grouped = new Map<string, CartItem[]>();
        ticketItems.forEach(item => {
          const eventId = item.eventId || "";
          grouped.set(eventId, [...(grouped.get(eventId) || []), item]);
        });
        const extraItems = cart.filter(item => item.type !== "ticket");
        const firstEventId = Array.from(grouped.keys())[0];
        if (extraItems.length > 0 && firstEventId) {
          grouped.set(firstEventId, [...(grouped.get(firstEventId) || []), ...extraItems]);
        }

        let confirmedReference = reference;
        let index = 0;
        for (const [eventId, items] of grouped.entries()) {
          const event = eventItems.find(item => item.id === eventId);
          const result = await ordersApi.confirm({
            eventId,
            gateway,
            reference: grouped.size === 1 ? reference : `${reference}-${index + 1}`,
            amount: index === 0 ? amount : items.reduce((sum, item) => sum + item.price * item.quantity, 0),
            tickets: items.map(item => ({
              tierId: item.type === "ticket" ? event?.tierId || item.tierId : undefined,
              type: item.type === "ticket" ? "GENERAL" : item.type.toUpperCase(),
              quantity: item.quantity,
              price: item.price,
            })),
          });
          if (index === 0 && result.orderId) {
            confirmedReference = result.orderId;
          }
          index += 1;
        }

        setVerifiedDetails(details);
        setTransactionRef(confirmedReference);
        setPaymentVerified(true);
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem(CART_STORAGE_KEY);
        }
        setStep(3);
        return true;
      } catch (err) {
        confirmationAttemptedRef.current = false;
        setPaymentVerified(false);
        setPaymentError(err instanceof Error ? err.message : "Unable to confirm your order");
        return false;
      } finally {
        setLoading(false);
      }
    },
    [cart, eventItems],
  );

  useEffect(() => {
    const sessionId = searchParams.get("session_id");
    const paypalToken = searchParams.get("token");
    const statusParam = searchParams.get("status");

    if (!((sessionId || paypalToken) && statusParam === "success")) return;
    if (!getStoredToken()) {
      router.replace("/login?redirect=/tickets");
      return;
    }

    const verifyCheckout = async () => {
      try {
        if (sessionId) {
          const res = await fetch(`/api/checkout/stripe/verify-session?session_id=${sessionId}`);
          const data = await res.json();
          if (!res.ok || !data.verified) {
            throw new Error(data.error || "Stripe payment verification failed");
          }
          const reference = data.paymentIntentId || data.sessionId || sessionId;
          await confirmBooking("stripe", reference, Number(data.amountTotal) || finalPrice, {
            gateway: "Stripe",
            sessionId: data.sessionId,
            intentId: data.paymentIntentId,
            amount: data.amountTotal,
            currency: data.currency,
            email: data.customerEmail,
          });
        } else if (paypalToken) {
          const res = await fetch("/api/checkout/paypal/capture-order", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ orderId: paypalToken }),
          });
          const data = await res.json();
          if (!res.ok || !data.verified) {
            throw new Error(data.error || "PayPal payment verification failed");
          }
          const reference = data.orderId || paypalToken;
          await confirmBooking("paypal", reference, finalPrice, {
            gateway: "PayPal",
            orderId: reference,
            payer: data.payer,
          });
        }
      } catch (err) {
        setPaymentVerified(false);
        setPaymentError(err instanceof Error ? err.message : "Payment verification failed");
      }
    };

    void verifyCheckout();
  }, [searchParams, router, confirmBooking, finalPrice]);

  const handleNext = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      setStep(prev => Math.min(prev + 1, STEPS.length - 1));
    }, 400);
  };

  useEffect(() => {
    if (step === 2 && paymentType === "card" && gatewayProvider === "stripe" && !clientSecret) {
      fetch("/api/checkout/stripe/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: finalPrice }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data.clientSecret) {
            setClientSecret(data.clientSecret);
          } else {
            setPaymentError(data.error || "Failed to initialize Stripe Elements");
          }
        })
        .catch((err) => {
          console.error("Init payment intent error:", err);
          setPaymentError("Could not reach Stripe gateway server.");
        });
    }
  }, [step, paymentType, gatewayProvider, clientSecret, finalPrice]);

  const handlePaypalPopup = async () => {
    setLoading(true);
    setPaymentError(null);

    try {
      const res = await fetch("/api/checkout/paypal/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: finalPrice,
          returnOrigin: window.location.origin,
        }),
      });

      const data = await res.json();
      if (!data.url) {
        throw new Error(data.error || "Failed to create PayPal order");
      }

      const width = 500;
      const height = 650;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      const popup = window.open(
        data.url,
        "PayPalCheckout",
        `width=${width},height=${height},left=${left},top=${top},status=yes,toolbar=no,menubar=no`
      );

      if (!popup) {
        window.location.href = data.url;
        return;
      }

      const pollTimer = setInterval(async () => {
        if (popup.closed) {
          clearInterval(pollTimer);
          setLoading(true);
          try {
            const capRes = await fetch("/api/checkout/paypal/capture-order", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ orderId: data.orderId }),
            });
            const capData = await capRes.json();
            if (!capRes.ok || !capData.verified) {
              throw new Error(capData.error || "PayPal payment verification failed");
            }
            await confirmBooking("paypal", data.orderId, finalPrice, {
              gateway: "PayPal",
              orderId: data.orderId,
              amount: finalPrice,
            });
          } catch (e) {
            console.error("Capture err:", e);
            setPaymentError(e instanceof Error ? e.message : "PayPal payment verification failed");
          } finally {
            setLoading(false);
          }
        }
      }, 1000);
    } catch (err) {
      console.error("PayPal error:", err);
      setPaymentError(err instanceof Error ? err.message : "Failed to launch PayPal checkout");
      setLoading(false);
    }
  };

  const handleBack = () => setStep(prev => Math.max(prev - 1, 0));

  const filteredEvents = eventItems.filter(e =>
    (e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.location.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.category.toLowerCase().includes(searchTerm.toLowerCase())) &&
    (eventType === "all" || e.type === eventType)
  );

  const eventTypeOptions = Array.from(new Set(eventItems.map(event => event.type).filter(Boolean))).sort();

  const totalPages = Math.ceil(filteredEvents.length / EVENTS_PER_PAGE);
  const paginatedEvents = filteredEvents.slice(
    (currentPage - 1) * EVENTS_PER_PAGE,
    currentPage * EVENTS_PER_PAGE
  );

  const totalSelectedTicketsQuantity = cart.filter(item => item.type === 'ticket').reduce((acc, item) => acc + item.quantity, 0);

  return (
    <main className="min-h-screen bg-slate-50 font-sans">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-24 sm:pt-32 pb-24 sm:pb-20 relative z-10">
        
        {/* Compact Top Header + Step Bar */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-4 sm:mb-8 gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="inline-flex items-center gap-1.5 text-orange-600 font-extrabold tracking-wider uppercase text-[10px] sm:text-xs">
                <Ticket className="w-3.5 h-3.5" /> Event Box Office
              </span>
              {currentUser && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>{currentUser.name} (Explorer)</span>
                  <button
                    onClick={() => {
                      clearStoredUser();
                      setCurrentUser(null);
                      router.push("/login?role=customer&redirect=/tickets");
                    }}
                    className="text-[9px] text-orange-600 font-bold hover:underline ml-0.5 cursor-pointer"
                    title="Switch Account"
                  >
                    Switch
                  </button>
                </span>
              )}
            </div>
            <h1 className="text-xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight leading-snug">
              {step === 0 && <>Explore & Book <span className="text-orange-600">Expo Events</span></>}
              {step === 1 && <>Order <span className="text-orange-600">Review & Pass</span></>}
              {step === 2 && <>Secure <span className="text-orange-600">Payment</span></>}
              {step === 3 && <>Your Digital <span className="text-orange-600">Expo Passport</span></>}
            </h1>
          </div>

          {/* Step Indicator Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {STEPS.map((s, i) => (
              <button
                key={s}
                onClick={() => i < step && setStep(i)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-bold transition-all shrink-0 ${
                  i === step
                    ? "bg-orange-600 text-white shadow-xs"
                    : i < step
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-white text-slate-400 border border-slate-200"
                }`}
              >
                <span className="w-3.5 h-3.5 rounded-full bg-black/10 flex items-center justify-center text-[9px]">
                  {i < step ? <Check className="w-2.5 h-2.5" /> : i + 1}
                </span>
                <span>{s}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Applied Business Invite / Referral Banner */}
        {activeInvite && (
          <div className="mb-4 rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Ticket className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-extrabold text-emerald-950 truncate">
                  {activeInvite.title}
                </p>
                <p className="text-[11px] text-emerald-700 font-semibold">
                  {activeInvite.isComplimentary
                    ? "Complimentary Partner Pass applied (100% off + Access Pass waived)"
                    : `${activeInvite.discountPercent}% partner referral discount applied automatically to your cart`}
                  {inviteDiscountAmount > 0 ? ` — Saving £${inviteDiscountAmount.toFixed(2)}` : ""}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setAppliedInvite(null);
                setInviteDismissed(true);
              }}
              aria-label="Remove invite"
              className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <AnimatePresence mode="wait">

          {/* STEP 0: EVENT SELECTION */}
          {step === 0 && (
            <motion.div
              key="step0"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {/* Compact Pass Banner + Search/Filter Row */}
              <div className="flex flex-col lg:flex-row gap-2.5 sm:gap-4 mb-4 sm:mb-6">
                <div className="flex flex-row gap-2 flex-1">
                  <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="Search events, cities, categories..."
                      className="w-full pl-9 pr-3 py-2 sm:py-2.5 bg-white rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-orange-500 text-xs sm:text-sm"
                      value={searchTerm}
                      onChange={(e) => {
                        setSearchTerm(e.target.value);
                        setCurrentPage(1);
                      }}
                    />
                  </div>
                  <div className="relative shrink-0">
                    <select
                      value={eventType}
                      onChange={(e) => {
                        setEventType(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="appearance-none pl-3 pr-8 py-2 sm:py-2.5 bg-white border border-slate-200 rounded-xl font-bold text-slate-700 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-orange-500"
                    >
                      <option value="all">All Types</option>
                      {eventTypeOptions.map(type => (
                        <option key={type} value={type}>
                          {type.charAt(0).toUpperCase() + type.slice(1)}
                        </option>
                      ))}
                    </select>
                    <Filter className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5 pointer-events-none" />
                  </div>
                </div>

                {/* Compact Pass Trigger Pill */}
                <div className="flex items-center justify-between bg-orange-50 border border-orange-200/80 px-3.5 py-2 rounded-xl gap-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-orange-600 shrink-0" />
                    <span className="text-[11px] sm:text-xs font-bold text-slate-800">
                      {activeTokenValidated || hasPassInCart ? "Platform Pass Active ✓" : "Need an All-Access Season Pass?"}
                    </span>
                  </div>
                  <button
                    onClick={() => setShowPassModal(true)}
                    className="px-3 py-1 bg-orange-600 text-white rounded-full text-[10px] sm:text-xs font-bold hover:bg-orange-700 transition-colors shrink-0"
                  >
                    {activeTokenValidated || hasPassInCart ? "View Pass" : "Get Pass"}
                  </button>
                </div>
              </div>
              {passesError && (
                <p className="mb-3 text-[11px] font-bold text-red-600">Unable to load season passes: {passesError}</p>
              )}

              {/* Events Grid - High Density with Vivid Thumbnails */}
              {eventsLoading && (
                <p className="mb-4 text-xs font-bold text-slate-500">Loading events...</p>
              )}
              {eventsError && (
                <p className="mb-4 text-xs font-bold text-red-600">Unable to load events: {eventsError}</p>
              )}
              {!eventsLoading && !eventsError && paginatedEvents.length === 0 ? (
                <div className="mb-6 rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center">
                  <p className="text-sm font-bold text-slate-900">No events available</p>
                  <p className="mt-1 text-xs text-slate-500">Check back once events are published.</p>
                </div>
              ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-6 mb-6">
                {paginatedEvents.map((event) => {
                  const isSelected = selectedEvents.includes(event.id);
                  return (
                    <div
                      key={event.id}
                      onClick={() => toggleEvent(event.id)}
                      className={`relative group rounded-2xl overflow-hidden cursor-pointer border-2 transition-all duration-300 flex flex-col bg-white ${
                        isSelected
                          ? "border-orange-600 shadow-lg"
                          : "border-slate-200/80 hover:border-orange-300 shadow-xs"
                      }`}
                    >
                      {/* Thumbnail Header */}
                      <div className="h-32 sm:h-40 relative bg-slate-900 overflow-hidden">
                        <img
                          src={event.fullImage || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=1200&auto=format&fit=crop"}
                          alt={event.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-90"
                          loading="lazy"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                        
                        <div className="absolute top-2.5 left-2.5 right-2.5 flex justify-between items-start">
                          <span className="bg-white/95 backdrop-blur-xs px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider text-slate-900 shadow-xs">
                            {event.category}
                          </span>
                          <div className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                            isSelected
                              ? "bg-orange-600 text-white shadow-md"
                              : "bg-black/40 backdrop-blur-xs text-white border border-white/30 group-hover:bg-orange-600"
                          }`}>
                            {isSelected ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                          </div>
                        </div>

                        <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between text-white">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold bg-black/50 backdrop-blur-xs px-2 py-0.5 rounded-md">
                            <Calendar className="w-3 h-3 text-orange-400" /> {event.date.split(",")[0]}
                          </span>
                          <span className="text-xs font-extrabold bg-orange-600 px-2 py-0.5 rounded-md">
                            £{event.price.toFixed(2)}
                          </span>
                        </div>
                      </div>

                      {/* Card Body */}
                      <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 mb-1 group-hover:text-orange-600 transition-colors line-clamp-1">
                            {event.name}
                          </h3>
                          <p className="flex items-center gap-1 text-slate-500 text-[11px] sm:text-xs mb-2.5">
                            <MapPin className="w-3 h-3 text-orange-600 shrink-0" />
                            <span className="truncate">{event.location}</span>
                          </p>
                        </div>

                        <div className="pt-2.5 border-t border-slate-100 flex justify-between items-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedEventInfo(event);
                              setShowInfoModal(true);
                            }}
                            className="text-[11px] font-bold text-slate-500 hover:text-orange-600 transition-colors inline-flex items-center gap-1"
                          >
                            <Info className="w-3 h-3" /> Details
                          </button>
                          <span className={`text-xs font-extrabold ${isSelected ? "text-orange-600" : "text-slate-700 group-hover:text-orange-600"}`}>
                            {isSelected ? "Selected ✓" : "Select Event →"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              )}

              {/* Compact Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-center items-center gap-2 mb-6">
                  <button
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                    className="p-2 rounded-lg border border-slate-200 bg-white disabled:opacity-30 hover:bg-slate-50"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="flex gap-1.5">
                    {Array.from({ length: totalPages }).map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentPage(i + 1)}
                        className={`w-8 h-8 rounded-lg font-bold text-xs transition-all ${
                          currentPage === i + 1
                            ? "bg-orange-600 text-white shadow-sm"
                            : "bg-white border border-slate-200 text-slate-600 hover:border-orange-600"
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>
                  <button
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                    className="p-2 rounded-lg border border-slate-200 bg-white disabled:opacity-30 hover:bg-slate-50"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Floating Collapsible Ticket Cart (Expanded by default, capped at 4 visible items then scrolls) */}
              <AnimatePresence>
                {cart.filter((i) => i.type === "ticket").length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 30 }}
                    className="fixed bottom-16 lg:bottom-6 left-3 right-3 lg:left-auto lg:right-8 lg:w-[440px] z-50 bg-slate-950 text-white rounded-2xl shadow-2xl border border-white/10 overflow-hidden"
                  >
                    {/* Collapsible Item List (max 4 rows ~ 216px, then scrolls) */}
                    <AnimatePresence initial={false}>
                      {isCartExpanded && (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.2 }}
                          className="overflow-hidden border-b border-white/10"
                        >
                          <div className="px-3.5 sm:px-4 pt-3 pb-2 flex items-center justify-between gap-2 border-b border-white/10">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse shrink-0" />
                              <span className="text-[11px] font-extrabold uppercase tracking-wider text-orange-400 truncate">
                                Your Ticket Cart ({totalSelectedTicketsQuantity}{" "}
                                {totalSelectedTicketsQuantity === 1 ? "Pass" : "Passes"})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => setIsCartExpanded(false)}
                              aria-label="Collapse ticket cart"
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                            >
                              <span>Minimize</span>
                              <ChevronDown className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="max-h-[216px] overflow-y-auto divide-y divide-white/10 px-3.5 sm:px-4 custom-scrollbar">
                            {cart
                              .filter((i) => i.type === "ticket")
                              .map((item) => (
                                <div
                                  key={`${item.id}-${item.eventId}`}
                                  className="h-[54px] flex items-center justify-between gap-2"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="text-xs font-bold text-white truncate leading-tight">
                                      {item.name}
                                    </p>
                                    <p className="text-[10px] text-slate-400">
                                      £{item.price.toFixed(2)} each
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <div className="inline-flex items-center rounded-lg border border-white/15 bg-white/5 overflow-hidden">
                                      <button
                                        type="button"
                                        onClick={() => updateQuantity(item.id, -1, item.eventId)}
                                        aria-label={`Decrease quantity for ${item.name}`}
                                        className="w-6 h-6 flex items-center justify-center text-slate-300 hover:bg-orange-600 hover:text-white transition-colors cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <span className="w-6 text-center text-[11px] font-black text-white">
                                        {item.quantity}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => updateQuantity(item.id, 1, item.eventId)}
                                        aria-label={`Increase quantity for ${item.name}`}
                                        className="w-6 h-6 flex items-center justify-center text-slate-300 hover:bg-orange-600 hover:text-white transition-colors cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <span className="text-xs font-extrabold text-white w-14 text-right">
                                      £{(item.price * item.quantity).toFixed(2)}
                                    </span>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        if (item.eventId) {
                                          setSelectedEvents((prev) =>
                                            prev.filter((id) => id !== item.eventId)
                                          );
                                        }
                                        removeFromCart(item.id, item.eventId);
                                      }}
                                      aria-label={`Remove ${item.name}`}
                                      className="p-1 rounded-md text-slate-400 hover:text-red-400 hover:bg-white/10 transition-colors cursor-pointer"
                                    >
                                      <X className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Always-Visible Footer Bar */}
                    <div className="p-3.5 sm:p-4 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => setIsCartExpanded((v) => !v)}
                        className="text-left group cursor-pointer min-w-0"
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse shrink-0" />
                          <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400 flex items-center gap-1">
                            <span>
                              {totalSelectedTicketsQuantity}{" "}
                              {totalSelectedTicketsQuantity === 1 ? "Pass" : "Passes"}
                            </span>
                            {isCartExpanded ? (
                              <ChevronDown className="w-3 h-3 text-slate-400 group-hover:text-white" />
                            ) : (
                              <ChevronUp className="w-3 h-3 text-slate-400 group-hover:text-white" />
                            )}
                          </span>
                        </div>
                        <p className="text-base sm:text-lg font-black text-white">
                          £
                          {cart
                            .filter((i) => i.type === "ticket")
                            .reduce((acc, i) => acc + i.price * i.quantity, 0)
                            .toFixed(2)}
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={handleNext}
                        className="px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white rounded-full font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 shadow-lg active:scale-95 transition-all shrink-0 cursor-pointer"
                      >
                        {loading ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <span>Review Order</span>
                            <ArrowRight className="w-4 h-4" />
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* STEP 1: REVIEW & ACCESS PASS TOKEN VALIDATION (Add-ons removed per Nov 25 review) */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              className="max-w-2xl mx-auto"
            >
              <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/80">
                <h2 className="text-base sm:text-xl font-extrabold mb-4 text-slate-900">Checkout Summary</h2>

                <div className="divide-y divide-slate-100 mb-5">
                  {cart.map((item, idx) => (
                    <div key={`${item.id}-${idx}`} className="flex justify-between items-center gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-slate-900 text-xs sm:text-sm truncate">{item.name}</p>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded uppercase bg-orange-100 text-orange-700 shrink-0">
                            {item.type}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400">{item.quantity} × £{item.price.toFixed(2)}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.type === "ticket" && (
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, -1, item.eventId)}
                              className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-orange-100 hover:text-orange-600 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-6 text-center text-[11px] font-black text-slate-900">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, 1, item.eventId)}
                              className="w-6 h-6 flex items-center justify-center text-slate-600 hover:bg-orange-100 hover:text-orange-600 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                        <span className="font-bold text-slate-900 text-xs sm:text-sm w-16 text-right">
                          £{(item.price * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Access Pass Code Validation - Clean flat section, no double container */}
                <div className="pt-4 pb-2 border-t border-slate-100 mb-4">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-orange-600" /> Redeem Access Pass Code
                    </span>
                    {!activeTokenValidated && (
                      <button
                        onClick={() => setShowPassModal(true)}
                        className="text-[11px] font-bold text-orange-600 hover:underline"
                      >
                        + Get Pass Token
                      </button>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mb-2.5">
                    Enter your Access Pass Token to waive the season entry fee and deduct directly from your pass wallet.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Enter access token"
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-orange-500 uppercase font-mono font-bold text-xs"
                      value={enteredToken}
                      onChange={(e) => setEnteredToken(e.target.value)}
                    />
                    <button
                      onClick={() => {
                        const code = enteredToken.trim().toLowerCase();
                        const matched = invites.find(invite => invite.code.toLowerCase() === code);
                        if (matched) {
                          setAppliedInvite(matched);
                          setInviteDismissed(true);
                          setInviteError(null);
                          if (matched.isComplimentary) setIsTokenValidated(true);
                        } else {
                          setInviteError("Invalid access token");
                        }
                      }}
                      className="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold hover:bg-orange-600 transition-all text-xs shrink-0"
                    >
                      {activeTokenValidated ? "Validated ✓" : "Validate"}
                    </button>
                  </div>
                  {activeTokenValidated && (
                    <p className="text-emerald-600 text-[11px] font-bold mt-2 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Pass Token Active — season pass fee waived!
                    </p>
                  )}
                  {(activeInviteError || invitesError) && (
                    <p className="text-red-600 text-[11px] font-bold mt-2">
                      {activeInviteError || `Unable to load access tokens: ${invitesError}`}
                    </p>
                  )}
                </div>

                {/* Cost Breakdown - Clean integrated breakdown, no nested box */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5 mb-6 text-xs sm:text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">Items Subtotal</span>
                    <span className="text-slate-900 font-bold">£{itemsTotal.toFixed(2)}</span>
                  </div>
                  {needsPassFee && (
                    <div className="flex justify-between items-center text-orange-600">
                      <div className="flex items-center gap-1">
                        <span className="font-bold">Season Platform Pass Fee</span>
                        <Tooltip content="Required if you do not have an active Access Pass token.">
                          <Info className="w-3.5 h-3.5 cursor-help" />
                        </Tooltip>
                      </div>
                      <span className="font-bold">£{passFee.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center">
                    <span className="text-slate-500">UK Booking Fee</span>
                    <span className="text-slate-900 font-bold">£{totalBookingFee.toFixed(2)}</span>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex justify-between items-center">
                    <div>
                      <span className="font-extrabold text-slate-900 text-sm sm:text-base">Total Payable</span>
                      <p className="text-[10px] text-slate-400">Includes 20% UK VAT</p>
                    </div>
                    <span className="font-black text-xl sm:text-2xl text-orange-600">£{finalPrice.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center gap-3">
                  <button
                    onClick={handleBack}
                    className="px-5 py-2.5 border border-slate-200 rounded-full font-bold text-xs sm:text-sm text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser || !getStoredToken()) {
                        router.replace("/login?redirect=/tickets");
                        return;
                      }
                      handleNext();
                    }}
                    className="px-6 py-2.5 sm:px-8 sm:py-3 bg-orange-600 text-white rounded-full font-bold text-xs sm:text-sm hover:bg-orange-700 transition-all shadow-md inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <span>{currentUser ? "Proceed to Payment" : "Sign In to Pay"}</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 2: PAYMENT */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 15 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -15 }}
              className="max-w-xl mx-auto"
            >
              <div className="bg-white p-4 sm:p-7 rounded-2xl sm:rounded-3xl shadow-sm border border-slate-200/80">
                <div className="flex items-center justify-between mb-1">
                  <h2 className="text-base sm:text-xl font-extrabold text-slate-900">Select Payment Method</h2>
                  <span className="text-[10px] font-bold text-orange-700 bg-orange-100/80 px-2 py-0.5 rounded-full uppercase tracking-wider">
                    Secure Payment
                  </span>
                </div>
                <p className="text-xs text-slate-500 mb-4">
                  Pay securely via Stripe or PayPal.
                </p>

                {/* Primary Method Selector (2 Clean Cards, 100% width grid) */}
                <div className="grid grid-cols-1 gap-2.5 mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentType("card");
                      setPaymentError(null);
                    }}
                    className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                      paymentType === "card"
                        ? "border-orange-600 bg-orange-50/40 shadow-xs"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div
                        className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                          paymentType === "card" ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <CreditCard className="w-4 h-4" />
                      </div>
                      {paymentType === "card" && <Check className="w-4 h-4 text-orange-600" />}
                    </div>
                    <p className="font-extrabold text-xs sm:text-sm text-slate-900">Card / PayPal</p>
                    <p className="text-[10px] text-slate-500 font-medium">Stripe & PayPal</p>
                  </button>

                </div>

                {/* WHEN CARD IS CHOSEN: STRIPE & PAYPAL POP OUT (Segmented Switcher) */}
                {paymentType === "card" && (
                  <div className="space-y-4 mb-4">
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                      <button
                        type="button"
                        onClick={() => {
                          setGatewayProvider("stripe");
                          setPaymentError(null);
                        }}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          gatewayProvider === "stripe"
                            ? "bg-white text-slate-900 shadow-xs border border-slate-200/80 font-extrabold"
                            : "text-slate-500 hover:text-slate-900"
                        }`}
                      >
                        <CreditCard className="w-3.5 h-3.5 text-indigo-600" />
                        <span>Stripe (Card)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGatewayProvider("paypal");
                          setPaymentError(null);
                        }}
                        className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                          gatewayProvider === "paypal"
                            ? "bg-white text-blue-900 shadow-xs border border-slate-200/80 font-extrabold"
                            : "text-slate-500 hover:text-blue-900"
                        }`}
                      >
                        <span className="font-black text-blue-600 italic text-xs">P</span>
                        <span>PayPal</span>
                      </button>
                    </div>

                    {/* STRIPE ELEMENTS (DIRECT EMBEDDED - NO DOUBLE CONTAINER) */}
                    {gatewayProvider === "stripe" && (
                      <div>
                        {!clientSecret ? (
                          <div className="py-6 flex flex-col items-center justify-center text-center">
                            {paymentError ? (
                              <p className="text-xs text-red-600 font-bold">{paymentError}</p>
                            ) : (
                              <>
                                <Loader2 className="w-6 h-6 text-orange-600 animate-spin mb-2" />
                                <p className="text-xs text-slate-500 font-bold">Mounting secure Stripe elements...</p>
                              </>
                            )}
                          </div>
                        ) : (
                          <Elements
                            stripe={stripePromise}
                            options={{
                              clientSecret,
                              appearance: {
                                theme: "stripe",
                                variables: {
                                  colorPrimary: "#ea580c",
                                  borderRadius: "12px",
                                  fontFamily: "Outfit, system-ui, sans-serif",
                                },
                              },
                            }}
                          >
                            <StripeCardForm
                              amount={finalPrice}
                              disabled={!agreedToTerms}
                              onSuccess={(intentId) => {
                                void confirmBooking("stripe", intentId, finalPrice, {
                                  gateway: "Stripe",
                                  intentId,
                                  amount: finalPrice,
                                });
                              }}
                              onError={(msg) => setPaymentError(msg)}
                            />
                          </Elements>
                        )}
                      </div>
                    )}

                    {/* PAYPAL CHECKOUT */}
                    {gatewayProvider === "paypal" && (
                      <div className="space-y-3 pt-1">
                        <div className="p-3 bg-blue-50/70 border border-blue-200/80 rounded-xl text-xs text-blue-900">
                          <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-blue-200/60 font-bold">
                            <span>PayPal Checkout</span>
                          </div>
                          <p className="text-[11px] text-blue-800 leading-relaxed">
                            Click below to approve checkout with PayPal.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handlePaypalPopup}
                          disabled={loading || !agreedToTerms}
                          className="w-full py-3 bg-[#0070BA] hover:bg-[#005ea6] text-white font-bold rounded-full text-xs sm:text-sm transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {loading ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Opening PayPal...</span>
                            </>
                          ) : (
                            <>
                              <span className="font-black text-amber-300 italic text-base">P</span>
                              <span>Pay £{finalPrice.toFixed(2)} with PayPal</span>
                              <ExternalLink className="w-3.5 h-3.5" />
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* ERROR ALERT */}
                {paymentError && (
                  <div className="p-3 bg-red-50 border border-red-200 rounded-2xl mb-4 text-xs text-red-700">
                    {paymentError}
                  </div>
                )}

                {/* TERMS CHECKBOX */}
                <label className="flex items-start gap-2.5 cursor-pointer py-1.5 px-1 mb-4">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500 shrink-0"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                  />
                  <span className="text-[11px] text-slate-600 leading-relaxed">
                    I agree to the 247GBS Terms of Service and Event Privacy Policy.
                  </span>
                </label>

                {/* AMOUNT DUE BANNER */}
                <div className="p-3.5 sm:p-4 bg-slate-950 text-white rounded-2xl mb-4 flex justify-between items-center">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-orange-400">Amount Due</span>
                    <p className="text-xl sm:text-2xl font-black">£{finalPrice.toFixed(2)}</p>
                  </div>
                  <ShieldCheck className="w-7 h-7 text-orange-500" />
                </div>

                {/* BACK BUTTON */}
                <div className="flex items-center">
                  <button
                    onClick={handleBack}
                    disabled={loading}
                    className="px-5 py-2.5 border border-slate-200 rounded-full font-bold text-xs sm:text-sm text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* STEP 3: DIGITAL PASSPORT & CONFIRMATION */}
          {step === 3 && !paymentVerified && (
            <div className="max-w-md mx-auto py-16 text-center">
              <Loader2 className="w-7 h-7 mx-auto mb-3 animate-spin text-orange-600" />
              <p className="text-xs font-bold text-slate-600">Confirming your order...</p>
            </div>
          )}
          {step === 3 && paymentVerified && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="max-w-md mx-auto"
            >
              {/* PAYMENT SETTLEMENT RECEIPT BADGE */}
              <div className="bg-emerald-50 border border-emerald-200/90 rounded-2xl p-3.5 mb-4 text-left shadow-xs">
                <div className="flex items-center justify-between mb-2 pb-2 border-b border-emerald-200/70">
                  <div className="flex items-center gap-1.5 text-emerald-900 font-black text-xs">
                    <Check className="w-4 h-4 text-emerald-600" />
                    <span>Payment Verified</span>
                  </div>
                  <span className="text-[10px] font-mono font-bold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded">
                    {transactionRef}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <p className="text-emerald-700/80 text-[10px] font-medium">Gateway & Channel</p>
                    <p className="font-bold text-slate-900">
                      {typeof verifiedDetails?.gateway === "string"
                        ? verifiedDetails.gateway
                        : gatewayProvider === "paypal" ? "PayPal" : "Stripe"}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-emerald-700/80 text-[10px] font-medium">Amount Settled</p>
                    <p className="font-black text-emerald-900">£{finalPrice.toFixed(2)}</p>
                  </div>
                </div>
              </div>

              <div className="bg-slate-950 text-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl shadow-xl border border-white/10 mb-5">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="bg-orange-600 text-[9px] font-black tracking-wider px-2 py-0.5 rounded uppercase inline-block mb-1">
                      Digital Passport
                    </span>
                    <h3 className="text-lg font-black tracking-tight">247GBS EXPO PASS</h3>
                  </div>
                  <div className="flex items-center gap-1 bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase border border-emerald-500/30">
                    <ShieldCheck className="w-3 h-3" /> Active
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 mb-4 text-xs bg-white/5 p-3 rounded-xl">
                  <div>
                    <p className="text-slate-400 text-[9px] uppercase font-bold">Access Tier</p>
                    <p className="font-bold text-orange-400">
                      {hasPassInCart ? "ALL-ACCESS PASS" : `${cart.filter(item => item.type === "ticket").length} EVENT TICKET(S)`}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-400 text-[9px] uppercase font-bold">Booked Assets</p>
                    <p className="font-bold text-white">{Math.max(1, cart.reduce((a, b) => a + b.quantity, 0))} Tickets</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-white/10">
                  <div className="bg-white p-1.5 rounded-lg">
                    <QrCode className="w-8 h-8 text-slate-950" />
                  </div>
                  <div className="text-right">
                    <p className="text-[9px] text-slate-400 font-bold uppercase">Passport ID</p>
                    <p className="text-xs font-mono font-bold text-orange-400">
                      {transactionRef ? transactionRef.slice(0, 18) : "PENDING"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="text-center bg-white p-4 sm:p-6 rounded-2xl border border-slate-200/80 shadow-xs">
                <h2 className="text-base sm:text-xl font-extrabold text-slate-900 mb-1">
                  {currentUser ? "Pass Issued & Synced" : "Continue to Central Hub Solution (CHS)"}
                </h2>
                <p className="text-xs text-slate-500 mb-4 leading-relaxed max-w-md mx-auto">
                  {currentUser
                    ? "Your passes are confirmed and linked to your account. Access your tickets anytime in your customer dashboard."
                    : "Your pass is generated! Sign in or complete your registration on Central Hub Solution (CHS) to verify your identity, save your passport, and return to Expo."}
                </p>

                <div className="flex flex-col sm:flex-row justify-center gap-2.5">
                  {currentUser ? (
                    <>
                      <Link
                        href="/dashboard/customer/tickets"
                        className="px-5 py-2.5 bg-orange-600 text-white rounded-full font-bold text-xs sm:text-sm hover:bg-orange-700 transition-all shadow-md inline-flex items-center justify-center gap-1.5"
                      >
                        <span>View My Passes</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                      <a
                        href={CHS_BASE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-full font-bold text-xs sm:text-sm hover:bg-slate-200 transition-all inline-flex items-center justify-center gap-1.5"
                      >
                        <span>Open CHS Portal</span>
                      </a>
                    </>
                  ) : (
                    <>
                      <a
                        href={CHS_BASE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-5 py-2.5 bg-orange-600 text-white rounded-full font-bold text-xs sm:text-sm hover:bg-orange-700 transition-all shadow-md inline-flex items-center justify-center gap-1.5"
                      >
                        <span>Continue to CHS</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </a>
                      <Link
                        href="/dashboard/customer/tickets"
                        className="px-4 py-2.5 bg-slate-100 text-slate-700 rounded-full font-bold text-xs sm:text-sm hover:bg-slate-200 transition-all inline-flex items-center justify-center gap-1.5"
                      >
                        <span>View My Passes</span>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Footer />

      {/* COMPACT EVENT DETAILS MODAL */}
      <Modal
        isOpen={showInfoModal}
        onClose={() => {
          setShowInfoModal(false);
          setSelectedEventInfo(null);
        }}
        title={selectedEventInfo?.name || "Event Details"}
      >
        {selectedEventInfo && (
          <div className="space-y-4">
            <div className="relative rounded-xl overflow-hidden bg-slate-900 h-36 sm:h-48">
              <img
                src={selectedEventInfo.fullImage || "https://images.unsplash.com/photo-1540575467063-178a50c2df87?q=80&w=1200&auto=format&fit=crop"}
                alt={selectedEventInfo.name}
                className="w-full h-full object-cover opacity-80"
              />
              <div className="absolute bottom-2.5 left-2.5 bg-black/60 backdrop-blur-xs text-white px-2.5 py-1 rounded-lg text-xs font-bold">
                {selectedEventInfo.date} • {selectedEventInfo.location}
              </div>
            </div>

            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">{selectedEventInfo.description}</p>

            <div className="bg-slate-50 p-3 rounded-xl space-y-1.5">
              <h5 className="font-bold text-slate-900 text-xs uppercase tracking-wider">Key Benefits</h5>
              {selectedEventInfo.benefits.map((benefit: string, i: number) => (
                <div key={i} className="text-xs text-slate-600 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" /> {benefit}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <div>
                <p className="text-[10px] text-slate-400 uppercase font-bold">Entry Ticket</p>
                <p className="text-lg font-black text-slate-900">£{Number(selectedEventInfo.price || 0).toFixed(2)}</p>
              </div>
              <button
                onClick={() => {
                  toggleEvent(selectedEventInfo.id);
                  setShowInfoModal(false);
                }}
                className="px-5 py-2.5 bg-orange-600 text-white rounded-full font-bold text-xs hover:bg-orange-700 transition-all shadow-md"
              >
                {selectedEvents.includes(selectedEventInfo.id) ? "Remove Event" : "Select Event"}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* COMPACT PASS MODAL */}
      <Modal
        isOpen={showPassModal}
        onClose={() => setShowPassModal(false)}
        title="Get Your Season Access Pass"
      >
        {passes.length === 0 ? (
          <div className="py-6 text-center">
            <p className="text-sm font-bold text-slate-900">No season passes available</p>
            <p className="mt-1 text-xs text-slate-500">Check back once passes are published.</p>
            <button
              onClick={() => setShowPassModal(false)}
              className="mt-4 px-5 py-2.5 rounded-full border border-slate-200 text-xs font-bold text-slate-600"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">Unlock all exhibitor events, workshops, and booth rewards with a Season Pass.</p>

            {passes.map((pass) => (
              <div key={pass.id} className="p-4 rounded-2xl border-2 border-orange-600 bg-orange-50/40">
                <div className="flex justify-between items-center mb-1">
                  <h3 className="text-sm font-extrabold text-slate-900">{pass.name}</h3>
                  <span className="text-xl font-black text-orange-600">£{pass.price}</span>
                </div>
                <p className="text-slate-500 text-xs mb-2.5">{pass.description}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  {pass.features.slice(0, 4).map(f => (
                    <div key={f} className="flex items-center gap-1 text-[10px] font-bold text-slate-700">
                      <Check className="w-3 h-3 text-emerald-500 shrink-0" /> {f}
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowPassModal(false)}
                className="px-4 py-2.5 text-slate-500 font-bold text-xs rounded-full border border-slate-200"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!currentUser || !getStoredToken()) {
                    router.replace("/login?redirect=/tickets");
                    return;
                  }
                  const pass = passes[0];
                  if (pass && !cart.some(i => i.id === pass.id)) {
                    addToCart(pass, 'pass');
                  }
                  setShowPassModal(false);
                  setStep(2);
                }}
                className="flex-1 py-2.5 bg-orange-600 text-white rounded-full font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-orange-700 transition-all shadow-md cursor-pointer"
              >
                <span>Proceed to Payment</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </main>
  );
}

export default function TicketsPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
      </div>
    }>
      <TicketsContent />
    </Suspense>
  );
}
