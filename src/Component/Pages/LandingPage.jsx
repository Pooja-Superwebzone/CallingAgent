import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams, useLocation } from "react-router-dom";
import CountUp from "./CountUp";
import richaHero from "/Richa.png";
import { signupTwillioUser, login, resendTwillioOtp } from "../../hooks/useAuth";
import service from "../../api/axios";
import toast from "react-hot-toast";
import {
  createPaymentOrder,
  creditMinutesAfterPayment,
  PENDING_PAYMENT_KEY,
  appendCouponToPendingPayment,
} from "../../api/payment";
import CouponCheckoutModal from "./CouponCheckoutModal";
import EnquiryPopup from "./EnquiryPopup";

export const plans = [
  {
    id: "prince",
    title: "Richa Prince Pack",
    subtitle: "500 + 500 minutes",
    price: "₹ 6,999",
    original: "₹ 13,999",
    minutes: 1000,
    link: "richa-prince-pack",
  },
  {
    id: "queen",
    title: "Richa Queen Pack",
    subtitle: "1,500 + 1,500 free minutes",
    price: "₹ 18,999",
    original: "",
    minutes: 3000,
    link: "richa-queen-pack",
  },
  {
    id: "king",
    title: "Richa King Pack",
    subtitle: "3,000 + 3,000 free minutes",
    price: "₹ 38,999",
    original: "",
    minutes: 6000,
    link: "richa-king-pack",
  },
  {
    id: "redjinni",
    title: "Redjinni AI",
    subtitle: "500 minutes free",
    price: "₹ 9,999",
    original: "₹ 20,000",
    minutes: 500,
    link: "redjinni",
  },
  {
    id: "certified_ai_training",
    title: "Certified AI Training",
    subtitle: "",
    price: "Free",
    original: "Rs. 999/-",
    link: "become-ai-certified-by-richa",
  },
  {
    id: "tithi_ai",
    title: "Tithi AI",
    subtitle: "",
    price: "₹ 6,999",
    original: "Rs. 29,999/-",
    link: "tithi-ai"
  },
  {
    id: "become_channel_partner",
    title: "Start Your Own AI Sales Agency",
    subtitle: "Only Talktime to be Purchased",
    price: "Free",
    // original: "Rs. 98,000/-",
    link: "become-channel-partner"
  },
  // {
  //   id: "trial",
  //   title: "Richa Trial Pack",
  //   subtitle: "1 Month Sales Executive Free",
  //   price: "₹ 18,999/-",
  //   original: "Rs. 38,000/-",
  //   link: "richa-trial-pack",
  // },
  // {
  //   id: "trial",
  //   title: "Richa Monthly Pack",
  //   subtitle: "1 Month Sales Executive Free",
  //   price: "₹ 14,999/month",
  //   original: "",
  //   link: "richa-monthly-trial-pack",
  // },
  // {
  //   id: "prince",
  //   title: "Richa Prince Pack",
  //   subtitle: "",
  //   price: "₹ 1,99,000/- + GST",
  //   original: "Rs. 3,98,000/-",
  //   link: "richa-prince-pack"
  // },
  // {
  //   id: "king",
  //   title: "Richa Monthly King Pack",
  //   subtitle: "",
  //   price: "₹28,999+/Month",
  //   original: "",
  //   link: "richa-monthly-king-pack",
  // },
  // {
  //   id: "demo_call",
  //   title: "Demo Call Pack",
  //   subtitle: "Try Richa AI with a Demo Call",
  //   price: "₹99/-",
  //   original: "Rs. 299/-",
  //   link: "paid_demo_trial_richa_ai",
  // },
  // {
  //   id: "mini",
  //   title: "Richa Mini Pack",
  //   subtitle: "1 Month Sales Executive Free",
  //   price: "₹ 49,000/- + GST",
  //   original: "Rs. 98,000/-",
  //   link: "richa-mini-pack"
  // },
  // {
  //   id: "become_training_channel_partner",
  //   title: "Become Training ASA",
  //   subtitle: "",
  //   price: "₹ 9,999 + GST",
  //   // original: "Rs. 98,000/-",
  //   link: "become-training-channel-partner"
  // },
  // {
  //   id: "richa_executive_pack",
  //   title: "Sales executive subscription Training ASA",
  //   subtitle: "You need any one plans pack then after you can purchase subscription pack",
  //   price: "₹ 9,999/Month + GST",
  //   // original: "Rs. 98,000/-",
  //   link: "richa-executive-pack"
  // },
  // {
  //   id: "richa_executive_pack_advance",
  //   title: "Sales executive subscription Training ASA",
  //   subtitle: "You need any one plans pack then after you can purchase subscription pack (additional benefit local indian number support)",
  //   price: "₹ 12,999/Month + GST",
  //   // original: "Rs. 98,000/-",
  //   link: "richa-executive-pack"
  // },
];

export const planFeatures = [
  {
    feature: "Life Time Validity (one time cost)",
    prince: { price: "₹ 6,999", original: "₹ 13,999" },
    queen: "₹ 18,999 + GST",
    king: "₹ 38,999 + GST",
  },
  {
    feature: "Included Minutes",
    prince: "500 + 500 minutes",
    queen: "1,500 + 1,500 free minutes",
    king: "3,000 + 3,000 free minutes",
  },
  {
    feature: "Agent Creation",
    prince: true,
    queen: true,
    king: true,
  },
  {
    feature: "Order Booking",
    prince: false,
    queen: true,
    king: true,
  },
  {
    feature: "AI Voice Call",
    prince: true,
    queen: true,
    king: true,
  },
  {
    feature: "CRM Software (free of cost)",
    prince: false,
    queen: false,
    king: true,
  },
  {
    feature: "Social media integration — leads get a direct call from Richa",
    prince: false,
    queen: false,
    king: true,
  },
  {
    feature: "Lead Auto Assign To Sales Executive",
    prince: false,
    queen: false,
    king: true,
  },
];

const renderPackCell = (value, tone = "indigo") => {
  if (typeof value === "boolean") {
    return value ? (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-base font-bold text-emerald-600">
        ✓
      </span>
    ) : (
      <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-base font-bold text-slate-400">
        ✕
      </span>
    );
  }

  if (value && typeof value === "object") {
    return (
      <span className="inline-flex flex-col items-center gap-0.5">
        {value.original ? (
          <span className="text-xs font-medium text-slate-400 line-through">{value.original}</span>
        ) : null}
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone === "fuchsia" ? "bg-fuchsia-50 text-fuchsia-700" : tone === "violet" ? "bg-violet-50 text-violet-700" : "bg-indigo-50 text-indigo-700"}`}>
          {value.price}
        </span>
      </span>
    );
  }

  const label = String(value);
  if (label.toLowerCase() === "cancelled") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-rose-700">
        Cancelled
      </span>
    );
  }

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold ${tone === "fuchsia" ? "bg-fuchsia-50 text-fuchsia-700" : tone === "violet" ? "bg-violet-50 text-violet-700" : "bg-indigo-50 text-indigo-700"}`}>
      {value}
    </span>
  );
};

const formatFranchiseFileSize = (bytes = 0) => {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const FranchiseDocDropzone = ({ id, label, hint, file, onFileChange }) => {
  const [isDragging, setIsDragging] = useState(false);

  const pickFile = (nextFile) => {
    if (!nextFile) return;
    onFileChange(nextFile);
  };

  return (
    <div className="text-left">
      <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wide text-slate-600">
        {label}
      </label>
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
          pickFile(e.dataTransfer.files?.[0] || null);
        }}
        className={`mt-2 rounded-2xl border-2 border-dashed p-4 transition ${
          isDragging
            ? "border-indigo-400 bg-indigo-50 shadow-sm"
            : file
              ? "border-emerald-200 bg-emerald-50/60"
              : "border-slate-200 bg-slate-50 hover:border-indigo-300 hover:bg-indigo-50/40"
        }`}
      >
        <input
          id={id}
          type="file"
          accept="image/*,.pdf"
          className="sr-only"
          onChange={(e) => {
            pickFile(e.target.files?.[0] || null);
            e.target.value = "";
          }}
        />

        {file ? (
          <div className="flex items-start gap-3">
            <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{file.name}</p>
              <p className="mt-0.5 text-xs text-slate-500">{formatFranchiseFileSize(file.size)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <label
                  htmlFor={id}
                  className="cursor-pointer rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  Replace
                </label>
                <button
                  type="button"
                  onClick={() => onFileChange(null)}
                  className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ) : (
          <label htmlFor={id} className="flex cursor-pointer flex-col items-center text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
            </span>
            <span className="mt-3 text-sm font-semibold text-slate-800">
              Drag & drop file here
            </span>
            <span className="mt-1 text-xs text-slate-500">
              or <span className="font-semibold text-indigo-600">browse</span> to upload
            </span>
            <span className="mt-2 text-[11px] text-slate-400">
              {hint || "Image or PDF"}
            </span>
          </label>
        )}
      </div>
    </div>
  );
};

const getStoredToken = (planId) => {
  if (typeof window === "undefined") return "";
  const planToken = localStorage.getItem(`plan_token_${planId}`) || "";
  const genericToken = localStorage.getItem("signup_token") || "";
  return planToken || genericToken || "";
};

const normalizeEmail = (email = "") => String(email).trim().toLowerCase();

const getSignupRoleForPlan = (planId = "") =>
  planId === "become_channel_partner" ? "channelpartner" : "admin";

const resolveStoredPlanIdFromRole = (role = "") =>
  role === "channelpartner" ? 18 : 8;

const resolveSubscriptionPlanIdFromRole = (role = "", fallbackPlanId = 8) =>
  role === "channelpartner" ? 8 : fallbackPlanId;

const getResolvedStoredPlanId = (role = "") => {
  if (typeof window === "undefined") {
    return resolveStoredPlanIdFromRole(role);
  }

  const cookiePlan = document.cookie.match(/(?:^|;\s*)user_plan=([^;]+)/)?.[1];
  const storedPlan =
    localStorage.getItem("user_plan") ||
    (cookiePlan ? decodeURIComponent(cookiePlan) : "") ||
    "";

  const parsedStoredPlan = Number(storedPlan);
  return Number.isFinite(parsedStoredPlan) && parsedStoredPlan > 0
    ? parsedStoredPlan
    : resolveStoredPlanIdFromRole(role);
};

const extractNumber = (str) => {
  if (!str) return 0;
  const match = String(str).match(/[\d,]+(?:\.\d+)?/);
  if (!match) return 0;
  const n = Number(match[0].replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const formatPhoneForPayment = (contactNo = "") => {
  const digits = String(contactNo).replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (String(contactNo).trim().startsWith("+")) return String(contactNo).trim();
  return digits ? `+${digits}` : String(contactNo || "").trim();
};

const ensureCashfreeReady = async (maxWaitMs = 8000) => {
  if (typeof window === "undefined") {
    throw new Error("Payment gateway is not available.");
  }
  if (window.cashfree) return window.cashfree;
  if (window.Cashfree) {
    window.cashfree = window.Cashfree({ mode: "production" });
    return window.cashfree;
  }

  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    if (window.Cashfree) {
      window.cashfree = window.Cashfree({ mode: "production" });
      return window.cashfree;
    }
  }

  throw new Error("Payment gateway is not ready yet. Please refresh and try again.");
};

const resolvePlanIdForCheckout = (plan, roleCookie) => {
  if (plan?.id === "become_channel_partner" || roleCookie === "channelpartner") {
    return 18;
  }
  return 8;
};

const isFreePlan = (plan) =>
  !plan ||
  String(plan.price || "")
    .trim()
    .toLowerCase() === "free";

const FRANCHISE_AGREEMENT_FILE = "Franchisee Agreement.docx";
const FRANCHISE_FEE_STANDARD = 100000;
const FRANCHISE_FEE_WITH_HEAD = 50000;
const FRANCHISE_FEE_CONCESSION = 10000;
const CGST_RATE = 0.09;
const SGST_RATE = 0.09;
const FRANCHISE_DISCOUNT_HEAD_NUMBERS = new Set([
  "7526909112",
  "9862711041",
  "7017164664",
  "7009201716",
  "9104198942",
  "8690905141",
  "9394025758",
  "7880039091"
]);

const getFranchiseInvoice = (customerCareHeadNo = "", concessionApplied = false) => {
  const digits = String(customerCareHeadNo).replace(/\D/g, "");
  const lastTen = digits.length > 10 ? digits.slice(-10) : digits;
  const hasHeadNo = FRANCHISE_DISCOUNT_HEAD_NUMBERS.has(lastTen);
  const base = concessionApplied
    ? FRANCHISE_FEE_CONCESSION
    : hasHeadNo
      ? FRANCHISE_FEE_WITH_HEAD
      : FRANCHISE_FEE_STANDARD;
  const cgst = Number((base * CGST_RATE).toFixed(2));
  const sgst = Number((base * SGST_RATE).toFixed(2));
  const total = Number((base + cgst + sgst).toFixed(2));
  return { base, cgst, sgst, total, hasHeadNo, concessionApplied };
};

const formatInrAmount = (amount) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);

const downloadFranchiseAgreement = async (event) => {
  event?.preventDefault();
  try {
    const response = await fetch(`/${encodeURIComponent(FRANCHISE_AGREEMENT_FILE)}`);
    if (!response.ok) {
      throw new Error("Failed to fetch file");
    }
    const blob = await response.blob();
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = FRANCHISE_AGREEMENT_FILE;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Error downloading franchise agreement:", error);
    toast.error("Failed to download Terms and Conditions. Please try again.");
  }
};

// Calculate discount percentage for a plan
export const calculateDiscountPercentage = (plan) => {
  if (!plan.original) return null;

  // Extract numbers from price strings (remove currency symbols, commas, etc.)
  const extractNumber = (str) => {
    if (!str) return 0;
    return parseFloat(str.replace(/[₹Rs.,\s\/-]/g, '')) || 0;
  };

  const originalPrice = extractNumber(plan.original);
  const currentPrice = extractNumber(plan.price);

  if (originalPrice === 0 || currentPrice === 0 || currentPrice >= originalPrice) return null;

  const discount = originalPrice - currentPrice;
  const percentage = Math.round((discount / originalPrice) * 100);
  return percentage;
};

// Get cashback percentage for a plan
export const getCashbackPercentage = (plan) => {
  switch (plan.id) {
    case "trial": // Richa trial pack
      return 53;
    case "mini": // Richa mini pack
      return 20;
    case "certified_ai_training": // Certificate AI training
      return null;
    case "prince": // Certificate AI training
      return 100; // No cashback
    case "tithi_ai": // Tithi AI plan
      return null; // No cashback
    case "demo_call": // Demo call
      return null; // No cashback
    case "become_channel_partner": // Become ASA
      return null; // No cashback
    case "become_training_channel_partner": // Become training ASA
      return null; // No cashback
    default:
      // For other plans, check if they include Sales Executive (100% cashback)
      const subtitle = (plan.subtitle || "").toLowerCase();
      const title = (plan.title || "").toLowerCase();
      if (subtitle.includes("sales executive") || title.includes("sales executive")) {
        return 100;
      }
      return null; // No cashback by default
  }
};

export default function LandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showSignup, setShowSignup] = useState(false);
  const [heroPlanGroup, setHeroPlanGroup] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [formValues, setFormValues] = useState({
    name: "",
    email: "",
    contact_no: "",
    location: "",
    customer_care_head_no: "",
    password: "",
    confirmPassword: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [storedToken, setStoredToken] = useState("");
  const [showPlanLoginModal, setShowPlanLoginModal] = useState(false);
  const [planLoginEmail, setPlanLoginEmail] = useState("");
  const [planLoginPassword, setPlanLoginPassword] = useState("");
  const [planLoginError, setPlanLoginError] = useState("");
  const [planLoginSubmitting, setPlanLoginSubmitting] = useState(false);
  const [channelPartnerFranchiseAccepted, setChannelPartnerFranchiseAccepted] =
    useState(false);
  const [franchiseConcessionOptIn, setFranchiseConcessionOptIn] = useState(false);
  const [franchiseStudent, setFranchiseStudent] = useState(false);
  const [franchiseFemale, setFranchiseFemale] = useState(false);
  const [franchiseAadhaarFile, setFranchiseAadhaarFile] = useState(null);
  const [franchiseStudentIdFile, setFranchiseStudentIdFile] = useState(null);
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [couponOriginalTotal, setCouponOriginalTotal] = useState(0);
  const pendingLandingCheckoutRef = useRef(null);

  const howRichaWorksSteps = [
    {
      title: "Signup first",
      desc: "Create your account in less than a minute to unlock Richa’s dashboard and tools.",
      accent: "from-indigo-600 to-fuchsia-600",
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" />
          <circle cx="9" cy="7" r="4" strokeWidth={2} />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 8v6m3-3h-6" />
        </svg>
      ),
    },
    {
      title: "Create your Agent",
      desc: "Choose your assistant type and goals—Richa creates the calling assistant for your business.",
      accent: "from-fuchsia-600 to-cyan-600",
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 3a2.25 2.25 0 00-2.25 2.25v1.5A2.25 2.25 0 015.25 9h-1.5A2.25 2.25 0 001.5 11.25v1.5A2.25 2.25 0 003.75 15h1.5A2.25 2.25 0 017.5 17.25v1.5A2.25 2.25 0 009.75 21h1.5A2.25 2.25 0 0013.5 18.75v-1.5A2.25 2.25 0 0115.75 15h1.5A2.25 2.25 0 0019.5 12.75v-1.5A2.25 2.25 0 0017.25 9h-1.5A2.25 2.25 0 0113.5 6.75v-1.5A2.25 2.25 0 0011.25 3h-1.5z" />
        </svg>
      ),
    },
    {
      title: "Dial & start calling",
      desc: "One click to start calls—Richa handles the conversation and follows your flow.",
      accent: "from-cyan-600 to-emerald-600",
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h2.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-1.7.85a11.042 11.042 0 005.516 5.516l.85-1.7a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
        </svg>
      ),
    },
    {
      title: "Upload your leads",
      desc: "Bulk upload Excel leads and call users one-by-one—perfect for campaigns and follow-ups.",
      accent: "from-emerald-600 to-indigo-600",
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 16v-8m0 0l-3 3m3-3l3 3" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 16.5a4.5 4.5 0 00-3.9-4.46A5.5 5.5 0 005.5 13.5a4 4 0 00.5 8h12a2 2 0 002-2v-3z" />
        </svg>
      ),
    },
    {
      title: "Schedule & message",
      desc: "Schedule WhatsApp templates, send WhatsApp messages, and create email templates to send emails too.",
      accent: "from-indigo-600 to-pink-600",
      icon: (
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16h6" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
    },
  ];

  const getCookie = (name) => {
    if (typeof document === "undefined") return "";
    const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
    return match ? decodeURIComponent(match[2]) : "";
  };

  const extractToken = (data) =>
    data?.token ||
    data?.access_token ||
    data?.jwt ||
    data?.api_token ||
    data?.data?.token ||
    data?.data?.access_token ||
    data?.data?.jwt ||
    data?.data?.api_token ||
    data?.data?.data?.token ||
    data?.data?.data?.jwt ||
    data?.data?.data?.api_token ||
    getCookie("token") ||
    getCookie("CallingAgent") ||
    "";

  const extractSignupUser = (data) =>
    data?.data?.data ||
    data?.data?.user ||
    data?.data ||
    data?.user ||
    null;

  // Handle URL-based plan selection
  useEffect(() => {
    const planQuery = searchParams.get("plan");
    const linkQuery = searchParams.get("link");
    const pathSlug = location.pathname.split("/").filter(Boolean).pop();

    const plan = plans.find(
      (p) =>
        p.id === planQuery ||
        p.link === planQuery ||
        p.link === linkQuery ||
        p.link === pathSlug
    );

    if (plan) {
      setSelectedPlan(plan);
      setStoredToken(getStoredToken(plan.id));
      setShowPlanLoginModal(false);
      resetPlanLoginForm();
      setShowSignup(true);
      // Optional: Remove the plan parameter from URL after opening modal
      // setSearchParams({});
    }
  }, [location.pathname, searchParams]);

  const resetFranchiseConcession = () => {
    setFranchiseConcessionOptIn(false);
    setFranchiseStudent(false);
    setFranchiseFemale(false);
    setFranchiseAadhaarFile(null);
    setFranchiseStudentIdFile(null);
  };

  const franchiseConcessionClaimed = franchiseStudent || franchiseFemale;
  const franchiseConcessionApplied =
    franchiseConcessionClaimed &&
    Boolean(franchiseAadhaarFile) &&
    (!franchiseStudent || Boolean(franchiseStudentIdFile));

  useEffect(() => {
    setChannelPartnerFranchiseAccepted(false);
    resetFranchiseConcession();
  }, [selectedPlan?.id]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.Cashfree) {
      window.cashfree = window.Cashfree({
        mode: "production",
      });
    }
  }, []);

  const princePlan = plans.find((p) => p.link === "richa-prince-pack");
  const queenPlan = plans.find((p) => p.link === "richa-queen-pack");
  const kingPlan = plans.find((p) => p.link === "richa-king-pack");
  const heroTithiPlans = [
    {
      id: "tithi_six_month",
      title: "6 Month Tithi AI",
      subtitle: "500 minutes talktime",
      price: "₹ 6,999",
      original: "₹ 7,500",
      minutes: 500,
      link: "tithi-ai",
    },
    {
      id: "tithi_one_year",
      title: "1 Year Tithi AI",
      subtitle: "1000+ minutes talktime",
      price: "₹ 13,500",
      original: "₹ 15,000",
      minutes: 1000,
      link: "tithi-ai",
    },
  ];
  const heroRichaPlans = [princePlan, queenPlan, kingPlan].filter(Boolean);

  const handlePlanPurchase = (plan) => {
    if (!plan) return;
    setHeroPlanGroup(null);
    setSelectedPlan(plan);
    setStoredToken(getStoredToken(plan.id));
    setShowPlanLoginModal(false);
    resetPlanLoginForm();
    setShowSignup(true);
  };

  const resetPlanLoginForm = () => {
    setPlanLoginEmail("");
    setPlanLoginPassword("");
    setPlanLoginError("");
    setPlanLoginSubmitting(false);
  };

  const closeSignupModal = () => {
    setShowSignup(false);
    setShowPlanLoginModal(false);
    resetPlanLoginForm();
    setChannelPartnerFranchiseAccepted(false);
    resetFranchiseConcession();
  };

  const persistSelectedPlan = (plan, token = "") => {
    if (typeof window === "undefined" || !plan) return;
    const storedPlanId = resolveStoredPlanIdFromRole(
      getSignupRoleForPlan(plan.id)
    );
    localStorage.setItem("user_plan", storedPlanId);
    localStorage.setItem("user_plan_title", plan.title);
    document.cookie = `user_plan=${encodeURIComponent(
      storedPlanId
    )}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `user_plan_title=${encodeURIComponent(
      plan.title
    )}; path=/; max-age=31536000; SameSite=Strict`;

    if (token) {
      localStorage.setItem("signup_token", token);
      localStorage.setItem(`plan_token_${plan.id}`, token);
      document.cookie = `token=${encodeURIComponent(
        token
      )}; path=/; max-age=31536000; SameSite=Strict`;
      document.cookie = `CallingAgent=${encodeURIComponent(
        token
      )}; path=/; max-age=31536000; SameSite=Strict`;
      setStoredToken(token);
    }
  };

  const finalizePlanCheckoutAfterAuth = async ({
    tokenToUse,
    userForFallbackId,
    email,
    resolvedName,
    resolvedContactNo,
    roleCookie,
    resolvedTwilioUser,
    emailVerifiedCookie,
    channelPartnerSuccessToast,
    customerCareHeadNo = "",
    franchiseConcessionApplied = false,
  }) => {
    if (typeof window === "undefined" || !selectedPlan || !tokenToUse) return;

    const normalizedEmail = normalizeEmail(email);
    persistSelectedPlan(selectedPlan, tokenToUse);
    localStorage.setItem("ibcrmtoken", tokenToUse);

    document.cookie = `role=${encodeURIComponent(roleCookie)}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `CallingAgent=${encodeURIComponent(
      tokenToUse
    )}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `twilio_user=${encodeURIComponent(
      resolvedTwilioUser
    )}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `email_verified=${encodeURIComponent(
      emailVerifiedCookie
    )}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `email=${encodeURIComponent(email)}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `name=${encodeURIComponent(
      resolvedName || ""
    )}; path=/; max-age=31536000; SameSite=Strict`;
    document.cookie = `contact_no=${encodeURIComponent(
      resolvedContactNo || ""
    )}; path=/; max-age=31536000; SameSite=Strict`;

    const storedPlanId = resolveStoredPlanIdFromRole(roleCookie);
    if (normalizedEmail) {
      localStorage.setItem(`user_plan_${normalizedEmail}`, storedPlanId);
      localStorage.setItem(`user_plan_title_${normalizedEmail}`, selectedPlan.title);
    }

    if (selectedPlan.id === "become_channel_partner") {
      try {
        const invoice = getFranchiseInvoice(customerCareHeadNo, franchiseConcessionApplied);
        const cashfree = await ensureCashfreeReady();
        const planId = resolvePlanIdForCheckout(selectedPlan, roleCookie);

        pendingLandingCheckoutRef.current = {
          cashfree,
          tokenToUse,
          email,
          resolvedName,
          resolvedContactNo,
          planId: Number(planId),
          planTitle: selectedPlan.title,
          checkoutKind: "franchise",
          userForFallbackId,
          channelPartnerSuccessToast,
        };
        await proceedLandingPaidPayment(invoice.total, null);
      } catch (err) {
        sessionStorage.removeItem(PENDING_PAYMENT_KEY);
        const message = err?.message || "Payment failed. Please try again.";
        toast.error(message);
        setSignupError(message);
        setShowSignup(true);
      }
      return;
    }

    if (selectedPlan.id === "certified_ai_training") {
      closeSignupModal();
      navigate(`/exam-info?email=${encodeURIComponent(email)}`, {
        replace: true,
      });
      return;
    }

    if (selectedPlan.id === "tithi_ai" && isFreePlan(selectedPlan)) {
      toast.success("Signup successful!");
      closeSignupModal();
      navigate("/tithi-ai", { replace: true });
      return;
    }

    if (isFreePlan(selectedPlan)) {
      toast.success("Signup successful!");
      closeSignupModal();
      navigate("/dashboard", { replace: true });
      return;
    }

    // Paid plan: show coupon popup, then Cashfree checkout.
    try {
      const cashfree = await ensureCashfreeReady();

      const baseAmount = extractNumber(selectedPlan.price);
      if (!baseAmount || baseAmount <= 0) {
        throw new Error("This plan price is not valid.");
      }

      const totalWithTax = Number((baseAmount * 1.18).toFixed(2));
      const planId = resolvePlanIdForCheckout(selectedPlan, roleCookie);

      pendingLandingCheckoutRef.current = {
        cashfree,
        tokenToUse,
        email,
        resolvedName,
        resolvedContactNo,
        planId: Number(planId),
        planTitle: selectedPlan.title,
      };
      setCouponOriginalTotal(totalWithTax);
      setCouponModalOpen(true);
    } catch (err) {
      sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      const message = err?.message || "Payment failed. Please try again.";
      toast.error(message);
      setSignupError(message);
      setShowSignup(true);
    }
  };

  const proceedLandingPaidPayment = async (finalTotal, coupon) => {
    setCouponModalOpen(false);
    const ctx = pendingLandingCheckoutRef.current;
    if (!ctx) return;

    const {
      cashfree,
      tokenToUse,
      email,
      resolvedName,
      resolvedContactNo,
      planId,
      planTitle,
      checkoutKind,
      userForFallbackId,
      channelPartnerSuccessToast,
    } = ctx;

    try {
      sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        JSON.stringify(
          appendCouponToPendingPayment(
            {
              type: "plan",
              email,
              planId,
              planTitle,
              authToken: tokenToUse,
              payableAmount: finalTotal,
            },
            coupon
          )
        )
      );

      const response = await createPaymentOrder({
        name: resolvedName || "Customer",
        email,
        phoneNumber: formatPhoneForPayment(resolvedContactNo),
        totalPayment: finalTotal,
        orderDesc: `Richa Plan Purchase - ${planTitle}`,
      });

      const paymentSessionId = response?.payment_id || "";
      if (!paymentSessionId) {
        throw new Error("Payment session id was not returned from create order API.");
      }

      closeSignupModal();

      const result = await cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });

      if (result?.error) {
        throw new Error(result.error?.message || "Payment failed.");
      }

      const ok =
        result?.paymentDetails ||
        result?.order?.order_status === "PAID" ||
        result?.transaction?.txStatus === "SUCCESS";

      if (!ok) {
        if (result?.redirect) return;
        throw new Error("Payment was not completed.");
      }

      if (checkoutKind === "franchise") {
        try {
          const profileRes = await service.get("Profile", {
            headers: { Authorization: `Bearer ${tokenToUse}` },
          });
          const profile = profileRes?.data?.data || {};
          const userId =
            profile?.id ||
            profile?.user_id ||
            profile?.twilio_create_id ||
            userForFallbackId?.id ||
            "";

          if (userId) {
            await service.post(
              "add-minute",
              { minute: "10", user_id: userId },
              { headers: { Authorization: `Bearer ${tokenToUse}` } }
            );
          }
        } catch (e) {
          console.warn("add-minute after franchise payment failed:", e);
        }

        sessionStorage.removeItem(PENDING_PAYMENT_KEY);
        toast.success(channelPartnerSuccessToast || "Payment successful!");
        navigate("/minutes", {
          replace: true,
          state: {
            showWelcome: true,
            trialMinutes: "10",
          },
        });
        return;
      }

      await creditMinutesAfterPayment({
        email,
        planId,
        authToken: tokenToUse,
      });

      sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      toast.success("Payment successful!");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      sessionStorage.removeItem(PENDING_PAYMENT_KEY);
      const message = err?.message || "Payment failed. Please try again.";
      toast.error(message);
      setSignupError(message);
      setShowSignup(true);
    }
  };

  const submitPlanCheckoutLogin = async () => {
    try {
      setPlanLoginError("");
      setPlanLoginSubmitting(true);
      const trimmedEmail = planLoginEmail.trim();
      if (!trimmedEmail || !planLoginPassword) {
        setPlanLoginError("Email and password are required.");
        return;
      }

      const res = await login({ email: trimmedEmail, password: planLoginPassword });
      const { token, data: user } = res;

      const resolvedEmail = user?.email?.trim() || trimmedEmail;
      const isAdminWithTwilioZero =
        user?.role === "admin" &&
        String(user?.twilio_user) === "0";

      if (!user?.email_verified_at && !isAdminWithTwilioZero) {
        toast.error("Email not verified. OTP sent to your email.");
        document.cookie = `email_verified=${encodeURIComponent(
          "false"
        )}; path=/; max-age=31536000; SameSite=Strict`;
        await resendTwillioOtp({ email: resolvedEmail });
        resetPlanLoginForm();
        setShowPlanLoginModal(false);
        closeSignupModal();
        navigate("/login?tab=login");
        return;
      }

      if (!token || !user) {
        toast.error("Invalid login response");
        return;
      }

      const resolvedName = user?.name || user?.emp_name || "";
      const resolvedContactNo = String(user?.contact_no ?? user?.mobile ?? "");

      await finalizePlanCheckoutAfterAuth({
        tokenToUse: token,
        userForFallbackId: user,
        email: resolvedEmail,
        resolvedName,
        resolvedContactNo,
        roleCookie: user?.role || "user",
        resolvedTwilioUser: String(user?.twilio_user ?? "0"),
        emailVerifiedCookie: user?.email_verified_at ? "true" : "false",
        channelPartnerSuccessToast: "Login successful",
        customerCareHeadNo: user?.customer_care_head_no || "",
      });
    } catch (err) {
      const message = err?.message || "Login failed. Please try again.";
      setPlanLoginError(message);
      toast.error(message);
    } finally {
      setPlanLoginSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-gradient-to-b from-white to-slate-50 text-slate-900 overflow-x-hidden">
      <div className="relative min-h-screen bg-gradient-to-b from-white to-slate-50 text-slate-900">
        {/* subtle background accents */}
        <div className="pointer-events-none absolute -top-24 -left-24 h-[28rem] w-[28rem] rounded-full bg-indigo-100 opacity-50 blur-3xl animate-float" />
        <div className="pointer-events-none absolute top-48 -right-24 h-[24rem] w-[24rem] rounded-full bg-fuchsia-100 opacity-50 blur-3xl animate-float anim-delay-300" />

        {/* header */}
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur animate-fade-in">
          <nav className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-500 text-white font-bold animate-pop-in">
                AI
              </div>
              <span className="text-lg font-semibold animate-fade-up anim-delay-150">
                Richa AI
              </span>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate("/contact-us")}
                className="inline-flex rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition animate-pop-in anim-delay-150 sm:px-4 sm:text-sm"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() => navigate("/privacy-policy")}
                className="inline-flex rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition animate-pop-in anim-delay-150 sm:px-4 sm:text-sm"
              >
                Privacy
              </button>
              <button
                type="button"
                onClick={() => navigate("/tutorial")}
                className="hidden sm:inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 transition animate-pop-in anim-delay-200"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                </svg>
                Tutorial
              </button>
              <button
                type="button"
                onClick={() => navigate("/login?tab=login")}
                className="hidden sm:inline-flex rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition animate-pop-in anim-delay-300"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => navigate("/login?tab=signup")}
                className="hidden sm:inline-flex rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 animate-pop-in anim-delay-450"
              >
                Signup
              </button>
            </div>
          </nav>
        </header>

        {/* hero */}
        <main className="mx-auto max-w-7xl px-6">
          <section className="grid items-center gap-12 py-14 md:grid-cols-2">
            {/* left */}
            <div className="animate-fade-up">
              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm animate-pop-in">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                AI Calling Assistant
              </span>

              <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight md:text-5xl animate-fade-up anim-delay-150">
                First  Ai Sales{" "}
                <span className="bg-gradient-to-r from-indigo-700 via-fuchsia-600 to-cyan-600 bg-clip-text text-transparent">
                  Agent Of The World
                </span>
                .
              </h1>

              <p className="mt-4 max-w-xl text-lg text-slate-600 animate-fade-up anim-delay-300">
                Automate outreach, schedule test drives, and respond to customer
                queries on WhatsApp & calls — beautifully, reliably, and fast.
              </p>

              <div className="mt-7 grid max-w-lg grid-cols-1 gap-3 sm:grid-cols-2 animate-pop-in anim-delay-450">
                <button
                  type="button"
                  onClick={() => setHeroPlanGroup("tithi")}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-fuchsia-200 bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-fuchsia-300 hover:shadow-md"
                >
                  <span>
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-fuchsia-600">Plan</span>
                    <span className="mt-0.5 block text-base font-bold text-slate-900">Tithi</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-3 py-2 text-xs font-semibold text-white shadow-sm">
                    Get started
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setHeroPlanGroup("richa")}
                  className="group flex items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-white px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <span>
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-indigo-600">Plan</span>
                    <span className="mt-0.5 block text-base font-bold text-slate-900">Richa</span>
                  </span>
                  <span className="inline-flex shrink-0 items-center rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm">
                    Get started
                  </span>
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate("/login?tab=login")}
                  className="rounded-2xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 animate-pop-in anim-delay-600"
                >
                  I already have an account
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/tutorial")}
                  className="rounded-2xl border border-indigo-300 bg-indigo-50 px-6 py-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-100 transition animate-pop-in anim-delay-750 flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  How It Works
                </button>
              </div>

              <div className="mt-8 grid w-full max-w-lg grid-cols-3 items-center rounded-2xl border border-slate-200 bg-white/70 p-4 text-center shadow-sm backdrop-blur animate-fade-up anim-delay-600">
                <div className="animate-fade-up">
                  <div className="text-2xl font-bold">
                    <CountUp to={10000000} duration={1800} suffix="+" />
                  </div>
                  <div className="text-xs text-slate-500">Calls handled</div>
                </div>
                <div className="border-l border-slate-200/70 h-10 mx-auto animate-fade-in anim-delay-150" />
                <div className="animate-fade-up anim-delay-300">
                  <div className="text-2xl font-bold">
                    <CountUp to={4.9} decimals={1} duration={1400} />
                    <span className="ml-1">/5</span>
                  </div>
                  <div className="text-xs text-slate-500">User rating</div>
                </div>
              </div>
            </div>

            {/* right visual */}
            <div className="relative animate-fade-up anim-delay-300">
              <div className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-indigo-200 to-fuchsia-200 blur-2xl opacity-70 animate-fade-in" />

              {/* richa hero image */}
              <div className="mt-4 rounded-2xl bg-slate-50/70 p-3 border border-slate-200 animate-fade-up">
                <img
                  src={richaHero}
                  alt="Richa AI assistant"
                  className="h-96 w-full object-cover rounded-2xl shadow-sm"
                />
              </div>
            </div>
          </section>

          {/* How Richa works (cards) */}
          <section className="pb-10">
            <div className="mx-auto max-w-7xl px-6">
              <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
                <div className="bg-gradient-to-r from-indigo-50 via-fuchsia-50 to-cyan-50 px-6 py-5">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 animate-fade-up">
                    How Richa works
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 animate-fade-up anim-delay-150">
                    Simple steps to start using Richa.
                  </p>
                </div>

                <div className="p-6">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {howRichaWorksSteps.map((step, idx) => (
                      <div
                        key={idx}
                        className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md animate-fade-up"
                        style={{ animationDelay: `${200 + idx * 140}ms` }}
                      >
                        <div className={`pointer-events-none absolute -top-16 -right-16 h-40 w-40 rounded-full bg-gradient-to-br ${step.accent} opacity-15 blur-2xl transition group-hover:opacity-25`} />
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-r ${step.accent} text-white shadow-sm`}>
                              {step.icon}
                            </div>
                            <div className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900 text-white font-extrabold shadow-sm">
                              {idx + 1}
                            </div>
                          </div>
                          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-slate-100 to-slate-200 opacity-80 group-hover:opacity-100 transition" />
                        </div>
                        <div className="mt-4">
                          <div className="text-sm font-extrabold text-slate-900">
                            {step.title}
                          </div>
                          <div className="mt-1 text-xs leading-relaxed text-slate-600">
                            {step.desc}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>


          <section className="pb-16">
            <div className="mx-auto px-4 flex gap-12 justify-between">
              <div className=" flex items-center justify-center">
                <div className="max-w-4xl w-full rounded-3xl bg-white pT-6 text-center ">

                  <h2 className="text-5xl md:text-5xl font-extrabold bg-gradient-to-r from-purple-500 via-pink-500 to-blue-500 bg-clip-text text-transparent">
                    Welcome to the world of AI
                  </h2>
                </div>
              </div>
              <div className="rounded-3xl border border-slate-200 bg-white p-7 text-center shadow-md transition hover:shadow-lg animate-fade-up anim-delay-300">
                <div className="mx-auto mb-3 h-10 w-10 rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-600 animate-float" />
                <h3 className="text-xl font-semibold">WhatsApp + Voice</h3>
                <p className="mt-2 text-slate-600">
                  Single inbox for messages & calls with AI follow-ups.
                </p>
              </div>
            </div>
          </section>
          <section className="pb-20 px-4">
            <div className="mx-auto max-w-6xl">
              <div className="mb-10 text-center">
                <span className="inline-flex items-center rounded-full border border-indigo-100 bg-indigo-50 px-4 py-1 text-xs font-semibold uppercase tracking-wider text-indigo-700">
                  Pack Comparison
                </span>
                <h2 className="mt-4 text-3xl font-extrabold text-slate-900 sm:text-4xl">
                  Richa AI Packs Explained
                </h2>
                <p className="mx-auto mt-3 max-w-2xl text-slate-600">
                  Compare features side by side and choose the best package for your growth.
                </p>
              </div>

              <div className="overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-[0_18px_45px_-25px_rgba(79,70,229,0.45)]">
                <div className="overflow-x-auto">
                  <table className="min-w-[860px] w-full text-sm">
                    <thead className="bg-gradient-to-r from-violet-50 via-indigo-50 to-fuchsia-50">
                      <tr>
                        <th className="w-[34%] px-6 py-5 text-left text-sm font-bold text-slate-800">
                          Richa AI Pack Feature
                        </th>
                        <th className="w-[22%] px-4 py-5 text-center">
                          <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-violet-700">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-violet-100 text-[12px] text-violet-700">
                              ♙
                            </span>
                            Richa Prince Pack
                            <span className="rounded-full bg-violet-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                              Best Seller
                            </span>
                          </div>
                        </th>
                        <th className="w-[22%] px-4 py-5 text-center">
                          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-indigo-700">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-[12px] text-indigo-700">
                              ♕
                            </span>
                            Richa Queen Pack
                          </div>
                        </th>
                        <th className="w-[22%] px-4 py-5 text-center">
                          <div className="inline-flex items-center gap-2 rounded-full border border-fuchsia-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wide text-fuchsia-700">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-fuchsia-100 text-[12px] text-fuchsia-700">
                              ♔
                            </span>
                            Richa King Pack
                          </div>
                        </th>
                      </tr>

                    </thead>

                    <tbody>
                      {planFeatures.map((item, i) => (
                        <tr
                          key={i}
                          className="border-t border-slate-100 transition-colors hover:bg-indigo-50/40"
                        >
                          <td className="px-6 py-4 font-medium text-slate-700">
                            {item.feature}
                          </td>
                          <td className="px-4 py-4 text-center">{renderPackCell(item.prince, "violet")}</td>
                          <td className="px-4 py-4 text-center">{renderPackCell(item.queen, "indigo")}</td>
                          <td className="px-4 py-4 text-center">{renderPackCell(item.king, "fuchsia")}</td>
                        </tr>
                      ))}
                      <tr>
                        <th className="px-6 pb-5 pt-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500" />
                        <th className="px-4 pb-5 pt-2 text-center">
                          <button
                            type="button"
                            onClick={() => handlePlanPurchase(princePlan)}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-violet-700"
                          >
                            <span>♙</span>
                            Get started
                          </button>
                        </th>
                        <th className="px-4 pb-5 pt-2 text-center">
                          <button
                            type="button"
                            onClick={() => handlePlanPurchase(queenPlan)}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                          >
                            <span>♕</span>
                            Get started
                          </button>
                        </th>
                        <th className="px-4 pb-5 pt-2 text-center">
                          <button
                            type="button"
                            onClick={() => handlePlanPurchase(kingPlan)}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-fuchsia-200 bg-fuchsia-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-fuchsia-700"
                          >
                            <span>♔</span>
                            Get started
                          </button>
                        </th>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </section>
          <section className="pb-16 mb:px-[25px]">
            <div className="mx-auto max-w-7xl">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-3xl font-bold mt-1">Choose Other Richa Plan</h2>
                  <p className="text-slate-600 mt-2">
                    Unlock benefits and scale with AI sales executives.
                  </p>
                </div>
              </div>

              <div className="mt-8 grid gap-6 animate-fade-up anim-delay-150 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
                {plans.map((plan) => {
                  const openPlan = () => {
                    if (plan.id === "redjinni") {
                      window.location.href = "/redjinni.html#enquire";
                      return;
                    }
                    setSelectedPlan(plan);
                    setStoredToken(getStoredToken(plan.id));
                    setShowPlanLoginModal(false);
                    resetPlanLoginForm();
                    setShowSignup(true);
                  };
                  return (
                  <div
                    key={`${plan.link}-${plan.title}-${plan.price}`}
                    role="button"
                    tabIndex={0}
                    onClick={openPlan}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") openPlan();
                    }}
                    className="group relative flex min-h-[320px] w-full flex-col rounded-3xl border border-slate-200 bg-white p-6 text-left text-slate-900 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
                  >
                    {/* Discount Percentage Badge - Top Right */}
                    {calculateDiscountPercentage(plan) && (
                      <div className="absolute -top-2 -right-2 z-10">
                        <span className="bg-red-500 text-white px-3 py-1 rounded-full text-xs font-bold shadow-lg">
                          {calculateDiscountPercentage(plan)}% OFF
                        </span>
                      </div>
                    )}

                    {/* Header Section with Title and Badges */}
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold leading-tight">{plan.title}</h3>
                        {plan.id !== 'prince' && plan.id !== 'queen' && plan.id !== 'king' && plan.id !== 'demo_call' ? null : (<>
                          <span className="inline-block mt-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 border border-indigo-100">
                            {plan.id === "prince"
                              ? "Best Seller"
                              : plan.id === "queen"
                              ? "Best deal"
                              : plan.id === "king"
                                ? "Popular"
                                : plan.id === "demo_call"
                                  ? "Demo"
                                  : ""}
                          </span>
                        </>)}
                      </div>

                      {/* Cashback Badge - Clean Design (Top Right Corner) */}
                      {getCashbackPercentage(plan) !== null && (
                        <div className="flex-shrink-0">
                          <div className="relative w-14 h-14">
                            {/* Subtle glow */}
                            <div className="absolute -inset-1 animate-ping bg-[#FFFF00] rounded-full blur-md "></div>

                            {/* Main badge */}
                            <div className="relative w-full h-full bg-[#FFFF00] rounded-full flex flex-col items-center justify-center shadow-lg border-2 border-white">
                              {/* Star icon */}
                              <svg
                                className="absolute -top-0.5 -right-0.5 w-3 h-3 text-white"
                                fill="currentColor"
                                viewBox="0 0 20 20"
                              >
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                              </svg>

                              {/* Text */}
                              <div className="text-center">
                                <div className="text-[10px] font-black text-[#000000] leading-none drop-shadow-md">
                                  {getCashbackPercentage(plan)}%
                                </div>
                                <div className="text-[6px] font-bold text-[#000000] leading-tight drop-shadow-md mt-0.5 uppercase tracking-wide">
                                  CASHBACK
                                </div>
                              </div>

                              {/* Shine */}
                              <div className="absolute top-0.5 left-0.5 w-6 h-6 bg-white/30 rounded-full blur-sm"></div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <p className="mt-2 text-sm text-slate-600 min-h-[20px]">{plan.subtitle}</p>

                    {plan.id === "become_channel_partner" ? (
                      <div className="mt-4">
                        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                          Franchise fee
                        </p>
                        <p className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
                          ₹1,00,000
                        </p>
                        <span className="mt-2 inline-flex rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
                          + GST
                        </span>
                      </div>
                    ) : (
                      <div className="mt-4 flex items-baseline justify-between">
                        <div className="flex flex-col">
                          {plan.original && (
                            <span className="text-sm line-through text-slate-400">{plan.original}</span>
                          )}
                          <span className="text-2xl font-extrabold">{plan.price}</span>
                        </div>
                        <span className="text-sm text-slate-500"> {plan.price == "Free" ? "" : "+GST"} </span>
                      </div>
                    )}

                    {plan.id === "become_channel_partner" || plan.id === "tithi_ai" || plan.id === "prince" || plan.id === "queen" || plan.id === "king" ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          const howTo =
                            plan.id === "become_channel_partner"
                              ? "/asa-how-it-works"
                              : plan.id === "tithi_ai"
                                ? "/tithi-how-it-works"
                                : "/richa-how-it-works";
                          navigate(howTo);
                        }}
                        className="mt-4 inline-flex w-full justify-center rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        How it works
                      </button>
                    ) : (
                      <div className="mt-5 flex items-center gap-2 text-sm text-slate-600">
                        <span className="h-2 w-2 rounded-full bg-indigo-500" />
                        <span>Unlock Benefits</span>
                      </div>
                    )}
                    <div className="mt-auto pt-3">
                      {plan.id === "redjinni" ? (
                        <a
                          href="/redjinni.html#enquire"
                          onClick={(event) => event.stopPropagation()}
                          className="inline-flex w-full justify-center rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow transition hover:bg-indigo-700"
                        >
                          Get started
                        </a>
                      ) : (
                        <div className="inline-flex w-full justify-center rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow transition hover:bg-indigo-700">
                          Get started
                        </div>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </section>
        </main>
        <footer className="border-t border-slate-200 bg-white/80 backdrop-blur animate-fade-in flex">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-6 py-6 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-1">
              <span>© {new Date().getFullYear()} Richa AI. All rights reserved.</span>
              <span className="text-xs text-slate-500">
                Redjinni Private Limited Pvt. Ltd.
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:items-end sm:text-right">
              <button
                type="button"
                onClick={() => navigate("/contact-us")}
                className="text-left font-medium text-indigo-600 hover:text-indigo-800 sm:text-right"
              >
                Contact Us
              </button>
              <button
                type="button"
                onClick={() => navigate("/privacy-policy")}
                className="text-left font-medium text-indigo-600 hover:text-indigo-800 sm:text-right"
              >
                Privacy Policy
              </button>
            </div>
          </div>
        </footer>

        {heroPlanGroup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4">
            <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-indigo-600">Choose a plan</p>
                  <h3 className="mt-1 text-xl font-bold text-slate-900">
                    {heroPlanGroup === "tithi" ? "Tithi" : "Richa"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setHeroPlanGroup(null)}
                  className="text-slate-400 hover:text-slate-600"
                  aria-label="Close"
                >
                  ✕
                </button>
              </div>
              <div className="mt-5 flex flex-col gap-3">
                {(heroPlanGroup === "tithi" ? heroTithiPlans : heroRichaPlans).map((plan) => (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => handlePlanPurchase(plan)}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50"
                  >
                    <span>
                      <span className="block text-sm font-semibold text-slate-900">{plan.title}</span>
                      {plan.subtitle ? (
                        <span className="mt-0.5 block text-xs text-slate-500">{plan.subtitle}</span>
                      ) : null}
                      <span className="mt-1 block text-sm font-bold text-indigo-700">{plan.price}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white">
                      Get started
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* signup modal */}
        {showSignup && selectedPlan && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 px-4">
            <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-indigo-600">Sign up to continue</p>
                  <h3 className="text-xl font-bold text-slate-900 mt-1">{selectedPlan.title}</h3>
                  <p className="text-sm text-slate-600">
                    {selectedPlan.id === "become_channel_partner"
                      ? "Review the franchise agreement, accept below, then complete signup."
                      : selectedPlan.subtitle || "Complete signup to proceed to payment."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeSignupModal}
                  className="text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <>
                <div className="mt-4 space-y-3">
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Business Name</label>
                      <input
                        type="text"
                        value={formValues.name}
                        onChange={(e) => setFormValues((v) => ({ ...v, name: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="Your name"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Contact No</label>
                      <input
                        type="text"
                        value={formValues.contact_no}
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, "");
                          if (value.length <= 10) setFormValues((v) => ({ ...v, contact_no: value }));
                        }}
                        maxLength={10}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="Enter contact number"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Location</label>
                      <input
                        type="text"
                        value={formValues.location}
                        onChange={(e) =>
                          setFormValues((v) => ({ ...v, location: e.target.value }))
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="Enter your city or location"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Email</label>
                      <input
                        type="email"
                        value={formValues.email}
                        onChange={(e) => setFormValues((v) => ({ ...v, email: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="you@example.com"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Customer Care Head No</label>
                      <input
                        type="text"
                        value={formValues.customer_care_head_no}
                        onChange={(e) => {
                          const value = e.target.value.replace(/\D/g, "");
                          if (value.length <= 10) {
                            setFormValues((v) => ({ ...v, customer_care_head_no: value }));
                            if (!getFranchiseInvoice(value).hasHeadNo) {
                              resetFranchiseConcession();
                            }
                          }
                        }}
                        maxLength={10}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="Enter customer care head number"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Password</label>
                      <input
                        type="password"
                        value={formValues.password}
                        onChange={(e) => setFormValues((v) => ({ ...v, password: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="Enter password"
                      />
                    </div>
                    <div>
                      <label className="text-sm font-semibold text-slate-700">Confirm Password</label>
                      <input
                        type="password"
                        value={formValues.confirmPassword}
                        onChange={(e) => setFormValues((v) => ({ ...v, confirmPassword: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                        placeholder="Re-enter password"
                      />
                    </div>

                    {selectedPlan.id === "become_channel_partner" ? (
                      (() => {
                        const invoice = getFranchiseInvoice(
                          formValues.customer_care_head_no,
                          franchiseConcessionApplied
                        );
                        return (
                          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                            <p className="font-semibold text-slate-900">Invoice</p>
                            <div className="mt-2 space-y-1.5">
                              <div className="flex justify-between gap-4">
                                <span>Franchise fee</span>
                                <span className="font-medium text-slate-900">
                                  {invoice.base < FRANCHISE_FEE_STANDARD ? (
                                    <span className="mr-2 text-slate-400 line-through">
                                      {formatInrAmount(FRANCHISE_FEE_STANDARD)}
                                    </span>
                                  ) : null}
                                  {formatInrAmount(invoice.base)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span>CGST (9%)</span>
                                <span className="font-medium text-slate-900">
                                  {formatInrAmount(invoice.cgst)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4">
                                <span>SGST (9%)</span>
                                <span className="font-medium text-slate-900">
                                  {formatInrAmount(invoice.sgst)}
                                </span>
                              </div>
                              <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 font-semibold text-slate-900">
                                <span>Total payable</span>
                                <span>{formatInrAmount(invoice.total)}</span>
                              </div>
                            </div>
                          </div>
                        );
                      })()
                    ) : null}

                    {selectedPlan.id === "become_channel_partner" ? (
                      <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                        <div className="flex items-start gap-3">
                          <input
                            id="landing-channel-franchise-accept"
                            type="checkbox"
                            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0"
                            checked={channelPartnerFranchiseAccepted}
                            onChange={(e) => setChannelPartnerFranchiseAccepted(e.target.checked)}
                          />
                          <div className="text-sm leading-relaxed text-slate-700">
                            <label
                              htmlFor="landing-channel-franchise-accept"
                              className="cursor-pointer"
                            >
                              I agree with this{" "}
                            </label>
                            <a
                              href={`/${encodeURIComponent(FRANCHISE_AGREEMENT_FILE)}`}
                              onClick={downloadFranchiseAgreement}
                              className="font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-800"
                            >
                              Terms and Conditions
                            </a>
                            <span>.</span>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    {signupError ? (
                      <div className="text-sm text-rose-600 font-medium">{signupError}</div>
                    ) : null}
                  </div>

                  <div className="mt-6 flex flex-col gap-4">
                    {selectedPlan.id === "become_channel_partner" ? null : (
                      <div className="text-sm text-slate-600">
                        {selectedPlan.original ? (
                          <span className="mr-2 text-slate-400 line-through">{selectedPlan.original}</span>
                        ) : null}
                        Price: <span className="font-semibold text-slate-900">{selectedPlan.price}</span>{" "}
                        <span className="text-xs text-slate-500">{selectedPlan.price == "Free" ? "" : "(+GST)"} </span>
                        {selectedPlan.minutes != null ? (
                          <span className="mt-1 block text-xs font-semibold text-indigo-700">
                            Included minutes: {selectedPlan.minutes}
                          </span>
                        ) : null}
                      </div>
                    )}
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
                      <button
                        type="button"
                        disabled={
                          submitting ||
                          !formValues.email ||
                          !formValues.name ||
                          !formValues.contact_no ||
                          formValues.contact_no.length !== 10 ||
                          !formValues.location.trim() ||
                          !formValues.password ||
                          formValues.password !== formValues.confirmPassword ||
                          (selectedPlan.id === "become_channel_partner" &&
                            (!channelPartnerFranchiseAccepted ||
                              (franchiseConcessionClaimed && !franchiseConcessionApplied)))
                        }
                        onClick={async () => {
                          try {
                            setSignupError("");
                            setSubmitting(true);
                            const payload = {
                              name: formValues.name,
                              email: formValues.email,
                              contact_no: formValues.contact_no,
                              location: formValues.location.trim(),
                              customer_care_head_no: formValues.customer_care_head_no,
                              password: formValues.password,
                              confirmPassword: formValues.confirmPassword,
                              minute: "10",
                              role: getSignupRoleForPlan(selectedPlan.id),
                            };

                            const data = await signupTwillioUser(payload);
                            const tokenRaw = extractToken(data);
                            const signupUser = extractSignupUser(data);
                            const tokenFromStorage = storedToken || getStoredToken(selectedPlan.id);
                            const tokenToUse = tokenRaw || tokenFromStorage || getCookie("token") || getCookie("CallingAgent");

                            if (!tokenToUse) {
                              console.warn("Token missing in signup response", data);
                              toast.error("Token missing from signup response");
                              setSubmitting(false);
                              return;
                            }

                            const signupRole = getSignupRoleForPlan(selectedPlan.id);
                            const resolvedTwilioUser = String(
                              signupUser?.twilio_user ??
                                signupUser?.twilioUser ??
                                (selectedPlan.id === "become_channel_partner" ? 1 : 0)
                            );
                            const resolvedEmailVerified =
                              signupUser?.email_verified_at
                                ? "true"
                                : (selectedPlan.id === "become_channel_partner"
                                  ? "true"
                                  : "false");

                            await finalizePlanCheckoutAfterAuth({
                              tokenToUse,
                              userForFallbackId: signupUser,
                              email: formValues.email,
                              resolvedName: formValues.name,
                              resolvedContactNo: formValues.contact_no,
                              roleCookie: signupRole,
                              resolvedTwilioUser,
                              emailVerifiedCookie: resolvedEmailVerified,
                              channelPartnerSuccessToast: "Signup successful",
                              customerCareHeadNo: formValues.customer_care_head_no,
                              franchiseConcessionApplied,
                            });
                          } catch (err) {
                            const message = err?.message || "Signup failed. Please try again.";
                            setSignupError(message);
                            toast.error(message);
                          } finally {
                            setSubmitting(false);
                          }
                        }}
                        className="inline-flex w-full flex-1 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
                      >
                        {submitting
                          ? "Submitting..."
                          : selectedPlan.price === "Free"
                            ? "Signup & Continue"
                            : "Signup & Pay"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPlanLoginEmail(formValues.email.trim());
                          setPlanLoginPassword("");
                          setPlanLoginError("");
                          setShowPlanLoginModal(true);
                        }}
                        className="inline-flex w-full flex-1 items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-700 sm:w-auto"
                      >
                        Login
                      </button>
                    </div>

                    {selectedPlan.id === "become_channel_partner" &&
                    getFranchiseInvoice(formValues.customer_care_head_no).hasHeadNo ? (
                      <div className="space-y-2">
                        <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                          <div className="flex items-start gap-3">
                            <input
                              id="landing-franchise-concession-optin"
                              type="checkbox"
                              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0"
                              checked={franchiseConcessionOptIn}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setFranchiseConcessionOptIn(checked);
                                if (!checked) {
                                  setFranchiseStudent(false);
                                  setFranchiseFemale(false);
                                  setFranchiseAadhaarFile(null);
                                  setFranchiseStudentIdFile(null);
                                }
                              }}
                            />
                            <label
                              htmlFor="landing-franchise-concession-optin"
                              className="cursor-pointer text-sm leading-relaxed text-slate-700"
                            >
                              I am a woman entrepreneur / student
                            </label>
                          </div>
                        </div>

                        {franchiseConcessionOptIn ? (
                          <div className="space-y-2">
                            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                              <div className="flex items-start gap-3">
                                <input
                                  id="landing-franchise-student"
                                  type="checkbox"
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0"
                                  checked={franchiseStudent}
                                  onChange={(e) => {
                                    setFranchiseStudent(e.target.checked);
                                    if (!e.target.checked) setFranchiseStudentIdFile(null);
                                  }}
                                />
                                <label
                                  htmlFor="landing-franchise-student"
                                  className="cursor-pointer text-sm leading-relaxed text-slate-700"
                                >
                                  Student
                                </label>
                              </div>
                            </div>
                            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                              <div className="flex items-start gap-3">
                                <input
                                  id="landing-franchise-woman"
                                  type="checkbox"
                                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600 focus:ring-2 focus:ring-indigo-500 focus:ring-offset-0"
                                  checked={franchiseFemale}
                                  onChange={(e) => setFranchiseFemale(e.target.checked)}
                                />
                                <label
                                  htmlFor="landing-franchise-woman"
                                  className="cursor-pointer text-sm leading-relaxed text-slate-700"
                                >
                                  Woman entrepreneur
                                </label>
                              </div>
                            </div>
                            {franchiseConcessionClaimed ? (
                              <div className="space-y-3 text-left">
                                <FranchiseDocDropzone
                                  id="landing-franchise-aadhaar"
                                  label="Aadhaar card"
                                  hint="PNG, JPG, or PDF"
                                  file={franchiseAadhaarFile}
                                  onFileChange={setFranchiseAadhaarFile}
                                />
                                {franchiseStudent ? (
                                  <FranchiseDocDropzone
                                    id="landing-franchise-student-id"
                                    label="Student ID"
                                    hint="PNG, JPG, or PDF"
                                    file={franchiseStudentIdFile}
                                    onFileChange={setFranchiseStudentIdFile}
                                  />
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
              </>
            </div>
          </div>
        )}

        {showPlanLoginModal && selectedPlan && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/65 px-4">
            <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-indigo-600">Log in to continue</p>
                  <h3 className="mt-1 text-xl font-bold text-slate-900">{selectedPlan.title}</h3>
                </div>
                <button
                  type="button"
                  aria-label="Close login"
                  onClick={() => {
                    resetPlanLoginForm();
                    setShowPlanLoginModal(false);
                  }}
                  className="shrink-0 text-slate-400 hover:text-slate-600"
                >
                  ✕
                </button>
              </div>

              <div className="mt-4 space-y-3">
                <div>
                  <label className="text-sm font-semibold text-slate-700">Email</label>
                  <input
                    type="email"
                    value={planLoginEmail}
                    onChange={(e) => setPlanLoginEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                    placeholder="you@example.com"
                    autoComplete="username"
                  />
                </div>
                <div>
                  <label className="text-sm font-semibold text-slate-700">Password</label>
                  <input
                    type="password"
                    value={planLoginPassword}
                    onChange={(e) => setPlanLoginPassword(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                    placeholder="Enter password"
                    autoComplete="current-password"
                  />
                </div>
                {planLoginError ? (
                  <div className="text-sm font-medium text-rose-600">{planLoginError}</div>
                ) : null}
              </div>

              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={() => {
                    resetPlanLoginForm();
                    setShowPlanLoginModal(false);
                  }}
                  className="text-sm font-semibold text-slate-600 hover:text-slate-900"
                >
                  ← Back to signup
                </button>
                <button
                  type="button"
                  disabled={
                    planLoginSubmitting ||
                    !planLoginEmail.trim() ||
                    !planLoginPassword
                  }
                  onClick={submitPlanCheckoutLogin}
                  className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {planLoginSubmitting
                    ? "Signing in..."
                    : selectedPlan.id === "become_channel_partner"
                      ? "Log in & Pay"
                      : "Log in & Continue"}
                </button>
              </div>
            </div>
          </div>
        )}
        <CouponCheckoutModal
          open={couponModalOpen}
          onClose={() => {
            setCouponModalOpen(false);
            pendingLandingCheckoutRef.current = null;
            sessionStorage.removeItem(PENDING_PAYMENT_KEY);
            ["CallingAgent", "role", "twilio_user", "email_verified", "email", "name", "contact_no", "token", "user_plan", "user_plan_title"].forEach((key) => {
              document.cookie = `${key}=; path=/; max-age=0`;
            });
            localStorage.removeItem("ibcrmtoken");
            localStorage.removeItem("signup_token");
            toast.error("Payment is required to complete Richa signup.");
            setShowSignup(true);
          }}
          originalTotal={couponOriginalTotal}
          onProceed={proceedLandingPaidPayment}
        />
        <EnquiryPopup
          blocked={showSignup || showPlanLoginModal || couponModalOpen || Boolean(heroPlanGroup)}
        />
      </div>
    </div>
  );
}
