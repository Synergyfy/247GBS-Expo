export interface Dispute {
  id: string;
  subject: string;
  complainant: string;
  complainantEmail?: string;
  respondent: string;
  respondentEmail?: string;
  status: "OPEN" | "REVIEW" | "MEDIATE" | "DECIDE";
  priority: "CRITICAL" | "HIGH" | "MEDIUM";
  date: string;
  amount: string;
  details: string;
  evidence: string;
  category?: string;
  sla?: string;
  ruling?: string;
  bookingRef?: string;
}

export const STAGES: { id: Dispute["status"]; label: string; color: string }[] = [
  { id: "OPEN", label: "Open Intake", color: "border-slate-300" },
  { id: "REVIEW", label: "Under Review", color: "border-blue-500" },
  { id: "MEDIATE", label: "Mediation", color: "border-purple-500" },
  { id: "DECIDE", label: "Final Decision", color: "border-orange-500" },
];
