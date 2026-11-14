
import React, { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import {
  login,
  signupTwillioUser,
  verifyEmailOtp,
  resendTwillioOtp,
} from "../../hooks/useAuth";
import service from "../../api/axios";
import { hasPurchasedPlan } from "../../api/userPlansApi";
import {
  createPaymentOrder,
  PENDING_PAYMENT_KEY,
  appendCouponToPendingPayment,
} from "../../api/payment";
import CouponCheckoutModal from "./CouponCheckoutModal";
import CustomerCareCall from "../../components/ui/CustomerCareCall";
import {
  requestPasswordResetOtp,
  resetPasswordWithOtp,
} from "../../api/forgotPassword";
import { AiOutlineEye, AiOutlineEyeInvisible } from "react-icons/ai";

const normalizeEmail = (email = "") => String(email).trim().toLowerCase();
const PLAN_ID_MAP = {
  default: "8",
};
const PLAN_TITLE_MAP = {
  become_channel_partner: "Become ASA",
};
const DEFAULT_PLAN_ID = PLAN_ID_MAP.default;
const DEFAULT_PLAN_TITLE = "Richa Trial Pack";

const RICHA_SIGNUP_PLANS = [
  { id: "prince", title: "Richa Prince Pack", price: 6999, original: 13999, minutes: 1000 },
  { id: "queen", title: "Richa Queen Pack", price: 18999, original: null, minutes: 2000 },
  { id: "king", title: "Richa King Pack", price: 38999, original: null, minutes: 0 },
];

const formatInr = (amount) =>
  `₹ ${Number(amount).toLocaleString("en-IN")}`;

const getSignupRoleForPlan = (planId = "") =>
  planId === "become_channel_partner" ? "channelpartner" : "admin";

const resolveStoredPlanIdFromRole = (role = "") =>
  role === "channelpartner" ? "18" : DEFAULT_PLAN_ID;

const syncStoredPlanForEmail = (email = "") => {
  if (typeof window === "undefined") return;
  const normalizedEmail = normalizeEmail(email);
  const storedPlan = normalizedEmail
    ? localStorage.getItem(`user_plan_${normalizedEmail}`) || ""
    : "";
  const storedPlanTitle = normalizedEmail
    ? localStorage.getItem(`user_plan_title_${normalizedEmail}`) || ""
    : "";

  if (storedPlan) {
    localStorage.setItem("user_plan", storedPlan);
    Cookies.set("user_plan", storedPlan, { expires: 365 });
  } else {
    localStorage.removeItem("user_plan");
    Cookies.remove("user_plan");
  }

  if (storedPlanTitle) {
    localStorage.setItem("user_plan_title", storedPlanTitle);
    Cookies.set("user_plan_title", storedPlanTitle, { expires: 365 });
  } else {
    localStorage.removeItem("user_plan_title");
    Cookies.remove("user_plan_title");
  }
  
};

const persistPlanForEmail = (email = "", planId = "", planTitle = "") => {
  if (typeof window === "undefined" || !planId) return;

  const normalizedEmail = normalizeEmail(email);
  const resolvedPlanId = resolveStoredPlanIdFromRole(
    getSignupRoleForPlan(planId)
  );
  const resolvedPlanTitle = planTitle || PLAN_TITLE_MAP[planId] || PLAN_TITLE_MAP[resolvedPlanId] || planId;

  if (normalizedEmail) {
    localStorage.setItem(`user_plan_${normalizedEmail}`, resolvedPlanId);
    localStorage.setItem(`user_plan_title_${normalizedEmail}`, resolvedPlanTitle);
    localStorage.setItem("user_plan", resolvedPlanId);
    localStorage.setItem("user_plan_title", resolvedPlanTitle);
    Cookies.set("user_plan", resolvedPlanId, { expires: 365 });
    Cookies.set("user_plan_title", resolvedPlanTitle, { expires: 365 });
  }
};

const ensureDefaultPlanForEmail = (email = "") => {
  if (typeof window === "undefined") return;

  const normalizedEmail = normalizeEmail(email);
  const existingPlan = normalizedEmail
    ? localStorage.getItem(`user_plan_${normalizedEmail}`) ||
    localStorage.getItem("user_plan") ||
    Cookies.get("user_plan") ||
    ""
    : localStorage.getItem("user_plan") || Cookies.get("user_plan") || "";

  if (existingPlan) return;

  localStorage.setItem("user_plan", DEFAULT_PLAN_ID);
  localStorage.setItem("user_plan_title", DEFAULT_PLAN_TITLE);
  Cookies.set("user_plan", DEFAULT_PLAN_ID, { expires: 365 });
  Cookies.set("user_plan_title", DEFAULT_PLAN_TITLE, { expires: 365 });

  if (normalizedEmail) {
    localStorage.setItem(`user_plan_${normalizedEmail}`, DEFAULT_PLAN_ID);
    localStorage.setItem(`user_plan_title_${normalizedEmail}`, DEFAULT_PLAN_TITLE);
  }
};

export default function LoginSignup() {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const signupPlanId = searchParams.get("plan") || "";
  const signupPlanTitle = PLAN_TITLE_MAP[signupPlanId] || "";

  const [activeTab, setActiveTab] = useState("login");
  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [signupData, setSignupData] = useState({
    name: "",
    email: "",
    contact_no: "",
    location: "",
    customer_care_head_no: "",
    password: "",
    confirmPassword: "",
  });

  const [richaPackId, setRichaPackId] = useState("queen");
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [couponOriginalTotal, setCouponOriginalTotal] = useState(0);
  const pendingSignupPayRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [showOtpModal, setShowOtpModal] = useState(false);
  const [otp, setOtp] = useState("");
  const [loginUnverified, setLoginUnverified] = useState(false);

  const [showTrainingChoiceModal, setShowTrainingChoiceModal] = useState(false);

  // Forgot password modal state
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotStep, setForgotStep] = useState("email"); // "email" | "otp_reset"
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotPassword, setForgotPassword] = useState("");
  const [forgotConfirmPassword, setForgotConfirmPassword] = useState("");
  const [forgotShowPassword, setForgotShowPassword] = useState(false);
  const [forgotShowConfirmPassword, setForgotShowConfirmPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    const tab = new URLSearchParams(location.search).get("tab");
    if (tab === "login" || tab === "signup") setActiveTab(tab);
  }, [location.search]);

  const handleTabClick = (tab) => {
    setActiveTab(tab);
    setErrors({});
    setLoginUnverified(false);
    navigate(`/login?tab=${tab}`);
  };

  const validateLogin = () => {
    const errs = {};
    if (!loginData.email) errs.email = "Email is required";
    if (!loginData.password) errs.password = "Password is required";
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const validateSignup = () => {
    const errs = {};
    if (!signupData.name) errs.name = "Name is required";
    if (!signupData.email) errs.email = "Email is required";
    if (!signupData.contact_no) errs.contact_no = "Contact number is required";
    if (!String(signupData.location || "").trim()) errs.location = "Location is required";
    if (!signupData.password) errs.password = "Password is required";
    if (signupData.password !== signupData.confirmPassword)
      errs.confirmPassword = "Passwords do not match";
    if (signupPlanId !== "become_channel_partner" && !RICHA_SIGNUP_PLANS.some((p) => p.id === richaPackId)) {
      errs.plan = "Select a paid Richa pack";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!validateLogin()) return;
    setLoading(true);
    setLoginUnverified(false);

    try {
      const res = await login(loginData);
      const { token, data: user } = res;

      const isAdminWithTwilioZero = user?.role === "admin" && String(user?.twilio_user) === "0";

      if (!user?.email_verified_at && !isAdminWithTwilioZero) {
        toast.error("Email not verified. OTP sent to your email.");
        setSignupData((prev) => ({ ...prev, email: loginData.email }));
        await resendTwillioOtp({ email: loginData.email });

        Cookies.set("email_verified", "false", { expires: 365 });

        setLoginUnverified(true);
        setShowOtpModal(true);
        return;
      }

      if (token && user) {
        const role = String(user?.role || "").trim().toLowerCase();
        const isAsa = role === "channelpartner" || role === "channel_partner";

        const loginEmail = String(user?.email || loginData.email || "").trim().toLowerCase();
        const skipPlanCheck = [
          "mverma2992@gmail.com",
          "manish.soni@claritygrowthadvisory.in",
        ].includes(loginEmail);

        if (isAsa && !skipPlanCheck) {
          const purchased = await hasPurchasedPlan();
          if (!purchased) {
            Cookies.remove("CallingAgent");
            Cookies.remove("role");
            Cookies.remove("twilio_user");
            localStorage.removeItem("ibcrmtoken");
            toast.error("Please purchase a plan first.");
            return;
          }
        }

        Cookies.set("CallingAgent", token, { expires: 365 });
        Cookies.set("role", user?.role || "user", { expires: 365 });
        Cookies.set("twilio_user", String(user?.twilio_user || "0"), { expires: 365 });
        Cookies.set("email_verified", user?.email_verified_at ? "true" : "false", { expires: 365 });
        Cookies.set("email", user?.email ? user?.email : "", { expires: 365 });
        syncStoredPlanForEmail(user?.email || loginData.email);
        ensureDefaultPlanForEmail(user?.email || loginData.email);

        toast.success("Login successful");
        navigate("/dashboard");
      } else {
        toast.error("Invalid login response");
      }
    } catch (error) {
      toast.error(error.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleSignupSubmit = async (e) => {
    e.preventDefault();
    if (!validateSignup()) return;
    setLoading(true);
    try {
      if (signupPlanId) {
        persistPlanForEmail(signupData.email, signupPlanId, signupPlanTitle);
      } else {
        const paidPack = RICHA_SIGNUP_PLANS.find((p) => p.id === richaPackId);
        if (paidPack) persistPlanForEmail(signupData.email, paidPack.id, paidPack.title);
      }
      const payload = {
        ...signupData,
        location: String(signupData.location || "").trim(),
        minute: "10",
        role: getSignupRoleForPlan(signupPlanId),
      };
      const res = await signupTwillioUser(payload);
      const { token, data: user } = res;

      if (token && user) {
        Cookies.set("CallingAgent", token, { expires: 365 });
        Cookies.set("role", user?.role || getSignupRoleForPlan(signupPlanId), { expires: 365 });
        Cookies.set("twilio_user", String(user?.twilio_user || "0"), { expires: 365 });
        Cookies.set("email_verified", user?.email_verified_at ? "true" : "false", { expires: 365 });
        Cookies.set("email", user?.email || signupData.email || "", { expires: 365 });
        if (signupPlanId) {
          persistPlanForEmail(user?.email || signupData.email, signupPlanId, signupPlanTitle);
        } else {
          ensureDefaultPlanForEmail(user?.email || signupData.email);
        }

        if (signupPlanId === "become_channel_partner") {
          try {
            const profileRes = await service.get("Profile", {
              headers: { Authorization: `Bearer ${token}` },
            });
            const profile = profileRes?.data?.data || {};
            const userId =
              profile?.id || profile?.user_id || profile?.twilio_create_id || user?.id || "";

            if (userId) {
              await service.post(
                "add-minute",
                { minute: "10", user_id: userId },
                { headers: { Authorization: `Bearer ${token}` } }
              );
            }
          } catch (e) {
            console.warn("add-minute after signup failed:", e);
          }
        }

        setShowOtpModal(true);
      } else {
        if (!signupPlanId) {
          ensureDefaultPlanForEmail(signupData.email);
        }
        toast.success("Signup successful! Please verify your email.");
        setShowOtpModal(true);
      }
    } catch (error) {
      toast.error(error.message || "Signup failed");
    } finally {
      setLoading(false);
    }
  };

  const handleOtpVerify = async () => {
    if (otp.length !== 6) {
      toast.error("Please enter a valid 6-digit OTP");
      return;
    }

    setLoading(true);
    try {
      const res = await verifyEmailOtp({ email: signupData.email, otp });

      const isVerified =
        res?.verified === true ||
        res?.status === "success" ||
        res?.message?.toLowerCase().includes("verified");

      if (isVerified) {
        toast.success("OTP verified successfully");
        setShowOtpModal(false);

        setTimeout(() => {
          if (activeTab === "login") {
            setLoginData((prev) => ({ ...prev, email: "" }));
          } else {
            setSignupData((prev) => ({ ...prev, email: "" }));
          }
        }, 3000);

        if (res.token && res.data) {
          Cookies.set("CallingAgent", res.token, { expires: 365 });
          Cookies.set("role", res.data?.role || getSignupRoleForPlan(signupPlanId), { expires: 365 });
          Cookies.set("twilio_user", String(res.data?.twilio_user || "0"), { expires: 365 });
          Cookies.set("email", res.data?.email || signupData.email || "", { expires: 365 });
          if (signupPlanId) {
            persistPlanForEmail(
              res.data?.email || signupData.email,
              signupPlanId,
              signupPlanTitle
            );
          } else {
            ensureDefaultPlanForEmail(res.data?.email || signupData.email);
          }

          // ✅ Now mark email as verified
          Cookies.set("email_verified", "true", { expires: 365 });
          syncStoredPlanForEmail(res.data?.email || signupData.email);
        } else {
          const token = Cookies.get("CallingAgent");
          if (!token) {
            toast.error("User session missing. Please login again.");
            navigate("/login?tab=login");
            return;
          }
          if (signupPlanId) {
            persistPlanForEmail(signupData.email, signupPlanId, signupPlanTitle);
          } else {
            ensureDefaultPlanForEmail(signupData.email);
          }
          syncStoredPlanForEmail(signupData.email);
        }

        // After twillio-email-verify success (OTP verified): trigger Perplexity call (signup only)
        try {
          if (activeTab === "signup") {
            const tokenToUse = res?.token || Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken");
            const digits = String(signupData?.contact_no || "").replace(/\D/g, "");
            if (tokenToUse && digits.length === 10) {
              await service.post(
                "start-call",
                { phone: `+91${digits}`, agent: "richa-signup" },
                { headers: { Authorization: `Bearer ${tokenToUse}` } }
              );
            }
          }
        } catch (e) {
          console.warn("start-call after OTP verify failed:", e);
        }

        const paidPack =
          signupPlanId === "become_channel_partner"
            ? null
            : RICHA_SIGNUP_PLANS.find((p) => p.id === richaPackId);

        if (paidPack && activeTab === "signup") {
          const tokenToUse = res?.token || Cookies.get("CallingAgent") || localStorage.getItem("ibcrmtoken");
          if (window.Cashfree && !window.cashfree) {
            window.cashfree = window.Cashfree({ mode: "production" });
          }
          if (!window.cashfree) {
            toast.error("Payment gateway is not ready. Signup stays incomplete until payment.");
            return;
          }
          const totalWithTax = Number((paidPack.price * 1.18).toFixed(2));
          persistPlanForEmail(signupData.email, paidPack.id, paidPack.title);
          pendingSignupPayRef.current = {
            cashfree: window.cashfree,
            tokenToUse,
            email: signupData.email,
            name: signupData.name,
            contactNo: signupData.contact_no,
            planTitle: paidPack.title,
            planId: 8,
          };
          setCouponOriginalTotal(totalWithTax);
          setCouponModalOpen(true);
          toast.success("Verify payment to finish signup.");
          return;
        }

        navigate("/dashboard", {
          state: {
            showWelcome: true,
            trialMinutes: "10",
          },
          replace: true,
        });
      } else {
        toast.error("Invalid OTP");
      }
    } catch (error) {
      toast.error(error.message || "OTP verification failed");
    } finally {
      setLoading(false);
    }
  };

  const clearUnpaidSignupSession = () => {
    ["CallingAgent", "role", "twilio_user", "email_verified", "email", "user_plan", "user_plan_title"].forEach((key) => {
      Cookies.remove(key);
    });
    localStorage.removeItem("ibcrmtoken");
    sessionStorage.removeItem(PENDING_PAYMENT_KEY);
  };

  const proceedSignupPayment = async (finalTotal, coupon) => {
    setCouponModalOpen(false);
    const ctx = pendingSignupPayRef.current;
    if (!ctx) return;
    try {
      sessionStorage.setItem(
        PENDING_PAYMENT_KEY,
        JSON.stringify(
          appendCouponToPendingPayment(
            {
              type: "plan",
              email: ctx.email,
              planId: ctx.planId,
              planTitle: ctx.planTitle,
              authToken: ctx.tokenToUse,
              payableAmount: finalTotal,
            },
            coupon
          )
        )
      );
      const digits = String(ctx.contactNo || "").replace(/\D/g, "");
      const response = await createPaymentOrder({
        name: ctx.name || "Customer",
        email: ctx.email,
        phoneNumber: digits.length === 10 ? `+91${digits}` : digits,
        totalPayment: finalTotal,
        orderDesc: `Richa Plan Purchase - ${ctx.planTitle}`,
      });
      const paymentSessionId = response?.payment_id || "";
      if (!paymentSessionId) throw new Error("Payment session was not created.");
      const result = await ctx.cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });
      if (result?.error) throw new Error(result.error?.message || "Payment failed.");
    } catch (err) {
      clearUnpaidSignupSession();
      toast.error(err?.message || "Payment is required to complete signup.");
    }
  };

  const resetForgotState = () => {
    setForgotStep("email");
    setForgotEmail("");
    setForgotOtp("");
    setForgotPassword("");
    setForgotConfirmPassword("");
    setForgotShowPassword(false);
    setForgotShowConfirmPassword(false);
    setForgotLoading(false);
  };

  const handleForgotSendOtp = async () => {
    const emailToUse = String(forgotEmail || loginData.email || "").trim();
    if (!emailToUse) {
      toast.error("Please enter your email to receive OTP.");
      return;
    }

    setForgotLoading(true);
    try {
      await requestPasswordResetOtp(emailToUse);
      setForgotEmail(emailToUse);
      setForgotStep("otp_reset");
      toast.success("OTP sent to your email.");
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to send OTP.";
      toast.error(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotResetPassword = async () => {
    if (String(forgotOtp || "").trim().length !== 6) {
      toast.error("Please enter a valid 6-digit OTP");
      return;
    }
    if (!forgotPassword || forgotPassword.length < 6) {
      toast.error("Password must be at least 6 characters");
      return;
    }
    if (forgotPassword !== forgotConfirmPassword) {
      toast.error("Password and confirm password must match");
      return;
    }

    setForgotLoading(true);
    try {
      await resetPasswordWithOtp({
        email: String(forgotEmail || "").trim(),
        otp: String(forgotOtp || "").trim(),
        new_password: forgotPassword,
        confirm_password: forgotConfirmPassword,
      });
      toast.success("Password updated. Please login with your new password.");
      setShowForgotModal(false);
      resetForgotState();
    } catch (error) {
      const msg =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to reset password.";
      toast.error(msg);
    } finally {
      setForgotLoading(false);
    }
  };

  return (
    <>
      {/* OTP Modal */}
      {showOtpModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl w-full max-w-sm shadow-xl relative">

            {/* Close Button in Top-Right */}
            <button
              onClick={() => {
                setShowOtpModal(false);
                setOtp(""); // Clear OTP input
                toast("Signup incomplete. OTP not verified.");
              }}
              className="absolute top-0  right-3 text-gray-500 hover:text-red-600 text-4xl font-bold"
              aria-label="Close"
            >
              &times;
            </button>

            <h2 className="text-2xl font-bold mb-7 mt-5 text-center">
              {activeTab === "login"
                ? "Verify Your Email to Continue"
                : "OTP Verification"}
            </h2>

            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              className="w-full px-4 py-2 border rounded-md mb-4 text-center text-xl tracking-widest"
              placeholder="------"
            />

            <button
              onClick={handleOtpVerify}
              className="bg-blue-600 text-white w-full py-2 rounded-md font-bold hover:bg-blue-700"
            >
              Verify OTP
            </button>
          </div>
        </div>

      )}

      {/* Training / Learn from Tutore Choice Modal */}
      {showTrainingChoiceModal && (
        <div
          className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-3"
          onClick={(e) =>
            e.target === e.currentTarget && setShowTrainingChoiceModal(false)
          }
        >
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-xl relative">
            <button
              onClick={() => setShowTrainingChoiceModal(false)}
              className="absolute top-0 right-3 text-gray-500 hover:text-red-600 text-4xl font-bold"
              aria-label="Close"
            >
              &times;
            </button>

            <h2 className="text-2xl font-bold mb-2 mt-5 text-center">
              I want to Learn Online From Tutor Rs 1999
            </h2>
            <p className="text-sm text-gray-600 text-center mb-6">
              Choose how you want to continue, or open{" "}
              <a
                href="https://training.infinitybrains.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-800"
              >
                Tutor
              </a>{" "}
              training.
            </p>

            <div className="grid gap-3">
              <button
                type="button"
                onClick={() => {
                  const userEmail =
                    (activeTab === "login" ? loginData.email : signupData.email) ||
                    "";
                  if (!String(userEmail).trim()) {
                    toast.error("Please enter your email first.");
                    return;
                  }
                  setShowTrainingChoiceModal(false);
                  navigate(`/exam-info?email=${encodeURIComponent(userEmail)}`);
                }}
                className="w-full rounded-2xl border border-gray-200 bg-white px-5 py-4 text-left shadow-sm transition hover:bg-gray-50"
              >
                <div className="text-base font-bold text-gray-900">
                  I Will Learn Myself (Free Training)
                </div>
                <div className="mt-1 text-sm text-gray-600">
                  Continue with free training at your own pace.
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowTrainingChoiceModal(false);
                  window.open(
                    "https://training.infinitybrains.com/",
                    "_blank",
                    "noopener,noreferrer"
                  );
                }}
                className="w-full rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 px-5 py-4 text-left shadow-sm transition hover:from-indigo-100 hover:to-purple-100"
              >
                <div className="text-base font-bold text-gray-900">
                  I want to learn from{" "}
                  <span className="text-indigo-600 underline underline-offset-2">
                    Tutor
                  </span>
                </div>
                <div className="mt-1 text-sm text-gray-600">
                  Open guided training on Infinity Brains.
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl w-full max-w-md shadow-xl relative">
            <button
              onClick={() => {
                setShowForgotModal(false);
                resetForgotState();
              }}
              className="absolute top-0 right-3 text-gray-500 hover:text-red-600 text-4xl font-bold"
              aria-label="Close"
            >
              &times;
            </button>

            <h2 className="text-2xl font-bold mb-6 mt-5 text-center">
              Forgot Password
            </h2>

            {forgotStep === "email" ? (
              <>
                <label className="block text-gray-700 font-medium mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 mb-4"
                  placeholder="you@example.com"
                  autoFocus
                />

                <button
                  type="button"
                  onClick={handleForgotSendOtp}
                  disabled={forgotLoading}
                  className={`bg-blue-600 text-white w-full py-3 rounded-xl font-bold hover:bg-blue-700 ${
                    forgotLoading ? "opacity-60 cursor-not-allowed" : ""
                  }`}
                >
                  {forgotLoading ? "Sending..." : "Send OTP"}
                </button>
              </>
            ) : (
              <>
                <div className="mb-4">
                  <label className="block text-gray-700 font-medium mb-1">
                    OTP
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={forgotOtp}
                    onChange={(e) =>
                      setForgotOtp(e.target.value.replace(/\\D/g, ""))
                    }
                    className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 text-center text-xl tracking-widest"
                    placeholder="------"
                  />
                  <div className="flex justify-between mt-2">
                    <button
                      type="button"
                      onClick={() => setForgotStep("email")}
                      className="text-sm text-gray-600 hover:text-gray-900"
                      disabled={forgotLoading}
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={handleForgotSendOtp}
                      className="text-sm text-blue-600 font-semibold hover:text-blue-700"
                      disabled={forgotLoading}
                    >
                      Resend OTP
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-gray-700 font-medium mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={forgotShowPassword ? "text" : "password"}
                      value={forgotPassword}
                      onChange={(e) => setForgotPassword(e.target.value)}
                      className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter new password"
                    />
                    <button
                      type="button"
                      onClick={() => setForgotShowPassword((v) => !v)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                      aria-label={
                        forgotShowPassword ? "Hide password" : "Show password"
                      }
                    >
                      {forgotShowPassword ? (
                        <AiOutlineEyeInvisible size={20} />
                      ) : (
                        <AiOutlineEye size={20} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="mb-4">
                  <label className="block text-gray-700 font-medium mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      type={forgotShowConfirmPassword ? "text" : "password"}
                      value={forgotConfirmPassword}
                      onChange={(e) =>
                        setForgotConfirmPassword(e.target.value)
                      }
                      className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Confirm new password"
                    />
                    <button
                      type="button"
                      onClick={() => setForgotShowConfirmPassword((v) => !v)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                      aria-label={
                        forgotShowConfirmPassword
                          ? "Hide confirm password"
                          : "Show confirm password"
                      }
                    >
                      {forgotShowConfirmPassword ? (
                        <AiOutlineEyeInvisible size={20} />
                      ) : (
                        <AiOutlineEye size={20} />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleForgotResetPassword}
                  disabled={forgotLoading}
                  className={`bg-blue-600 text-white w-full py-3 rounded-xl font-bold hover:bg-blue-700 ${
                    forgotLoading ? "opacity-60 cursor-not-allowed" : ""
                  }`}
                >
                  {forgotLoading ? "Updating..." : "Reset Password"}
                </button>
              </>
            )}
          </div>
        </div>
      )}


      <div id="top" className="flex flex-col md:flex-row items-center justify-center min-h-screen px-4 py-8">
        <div className="w-full sm:w-2/3 md:w-1/3 flex justify-center items-center h-auto sm:h-[50vh] md:h-[60vh] lg:h-[70vh] p-4">
          <img
            src="/Richa.png"
            alt="Login Visual"
            className="w-auto h-full max-h-[70vh] object-cover rounded-3xl shadow-lg"
          />
        </div>

        <div className="w-full md:w-1/2 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex">
              <button
                onClick={() => handleTabClick("login")}
                className={`w-1/2 py-3 rounded-tl-2xl text-lg font-bold ${activeTab === "login" ? "bg-blue-600 text-white" : "bg-blue-200 text-gray-700"
                  }`}
              >
                Login
              </button>
              <button
                onClick={() => handleTabClick("signup")}
                className={`w-1/2 py-3 rounded-tr-2xl text-lg font-bold ${activeTab === "signup" ? "bg-blue-600 text-white" : "bg-blue-200 text-gray-700"
                  }`}
              >
                Signup
              </button>
            </div>

            <form onSubmit={activeTab === "login" ? handleLoginSubmit : handleSignupSubmit} className="p-8">
              <h2 className="text-3xl font-extrabold text-center text-gray-700 mb-6">
                {activeTab === "login" ? "Login" : "Signup"}
              </h2>

              {activeTab === "signup" && (
                <>
                  <div className="mb-4">
                    <label className="block text-gray-700 font-medium mb-1">Business Name</label>
                    <input
                      type="text"
                      value={signupData.name}
                      onChange={(e) => setSignupData({ ...signupData, name: e.target.value })}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 ${errors.name ? "border-red-500 focus:ring-red-300" : "focus:ring-blue-500"
                        }`}
                      placeholder="Enter your name"
                    />
                    {errors.name && <p className="text-red-500 text-sm">{errors.name}</p>}
                  </div>
                  <div className="mb-4">
                    <label className="block text-gray-700 font-medium mb-1">Contact No</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={signupData.contact_no}
                      onChange={(e) => {
                        const value = e.target.value.replace(/\D/g, "");
                        if (value.length <= 10) {
                          setSignupData({ ...signupData, contact_no: value });
                          setErrors((prev) => {
                            const next = { ...(prev || {}) };
                            if (!value) next.contact_no = "Contact number is required";
                            else if (value.length < 10) next.contact_no = "Contact number must be 10 digits";
                            else delete next.contact_no;
                            return next;
                          });
                        }
                      }}
                      onBlur={() => {
                        const value = String(signupData.contact_no || "").trim();
                        setErrors((prev) => {
                          const next = { ...(prev || {}) };
                          if (!value) next.contact_no = "Contact number is required";
                          else if (value.length < 10) next.contact_no = "Contact number must be 10 digits";
                          else delete next.contact_no;
                          return next;
                        });
                      }}
                      maxLength={10}
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 ${errors.contact_no ? "border-red-500 focus:ring-red-300" : "focus:ring-blue-500"
                        }`}
                      placeholder="Enter contact number"
                    />
                    {errors.contact_no && <p className="text-red-500 text-sm">{errors.contact_no}</p>}
                  </div>
                  <div className="mb-4">
                    <label className="block text-gray-700 font-medium mb-1">Location</label>
                    <input
                      type="text"
                      value={signupData.location}
                      onChange={(e) =>
                        setSignupData({ ...signupData, location: e.target.value })
                      }
                      className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 ${errors.location ? "border-red-500 focus:ring-red-300" : "focus:ring-blue-500"
                        }`}
                      placeholder="Enter your city or location"
                    />
                    {errors.location && <p className="text-red-500 text-sm">{errors.location}</p>}
                  </div>
                </>
              )}


              <div className="mb-4">
                <label className="block text-gray-700 font-medium mb-1">Email</label>
                <input
                  type="email"
                  value={activeTab === "login" ? loginData.email : signupData.email}
                  onChange={(e) =>
                    activeTab === "login"
                      ? setLoginData({ ...loginData, email: e.target.value })
                      : setSignupData({ ...signupData, email: e.target.value })
                  }
                  className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 ${errors.email ? "border-red-500 focus:ring-red-300" : "focus:ring-blue-500"
                    }`}
                  placeholder="you@example.com"
                />
                {errors.email && <p className="text-red-500 text-sm">{errors.email}</p>}
              </div>

              {activeTab === "signup" && (
                <div className="mb-4">
                  <label className="block text-gray-700 font-medium mb-1">Customer Care Head No</label>
                  <input
                    type="text"
                    value={signupData.customer_care_head_no}
                    onChange={(e) => {
                      const value = e.target.value.replace(/\D/g, "");
                      if (value.length <= 10) {
                        setSignupData({ ...signupData, customer_care_head_no: value });
                      }
                    }}
                    maxLength={10}
                    className="w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter customer care head number"
                  />
                </div>
              )}

              {/* Password */}
              <div className="mb-4">
                <label className="block text-gray-700 font-medium mb-1">Password</label>
                <input
                  type="password"
                  value={activeTab === "login" ? loginData.password : signupData.password}
                  onChange={(e) =>
                    activeTab === "login"
                      ? setLoginData({ ...loginData, password: e.target.value })
                      : setSignupData({ ...signupData, password: e.target.value })
                  }
                  className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 ${errors.password ? "border-red-500 focus:ring-red-300" : "focus:ring-blue-500"
                    }`}
                  placeholder="Enter password"
                />

              </div>

              {/* Forgot Password link (Login only) */}
              {activeTab === "login" && (
                <div className="text-right -mt-2 mb-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotModal(true);
                      setForgotEmail(String(loginData.email || "").trim());
                      setForgotStep("email");
                    }}
                    className="text-sm text-blue-600 font-semibold hover:text-blue-700"
                  >
                    Forgot password?
                  </button>
                </div>
              )}


              {/* Confirm Password */}
              {activeTab === "signup" && (
                <div className="mb-4">
                  <label className="block text-gray-700 font-medium mb-1">Confirm Password</label>
                  <input
                    type="password"
                    value={signupData.confirmPassword}
                    onChange={(e) => setSignupData({ ...signupData, confirmPassword: e.target.value })}
                    className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 ${errors.confirmPassword ? "border-red-500 focus:ring-red-300" : "focus:ring-blue-500"
                      }`}
                    placeholder="Re-enter password"
                  />
                  {errors.confirmPassword && <p className="text-red-500 text-sm">{errors.confirmPassword}</p>}
                </div>
              )}

              {activeTab === "signup" && signupPlanId !== "become_channel_partner" && (
                <div className="mb-4">
                  <label className="block text-gray-700 font-medium mb-2">Select plan</label>
                  <div className="space-y-2">
                    {RICHA_SIGNUP_PLANS.map((pack) => (
                      <button
                        key={pack.id}
                        type="button"
                        onClick={() => setRichaPackId(pack.id)}
                        className={`w-full rounded-xl border px-3 py-2 text-left ${
                          richaPackId === pack.id ? "border-blue-600 bg-blue-50" : "border-gray-200"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-gray-800">{pack.title}</span>
                          <span className="text-sm font-bold text-gray-900">{formatInr(pack.price)}</span>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between text-xs text-gray-500">
                          <span>{pack.minutes.toLocaleString("en-IN")} minutes</span>
                          {pack.original ? (
                            <span className="line-through">{formatInr(pack.original)}</span>
                          ) : (
                            <span>+ GST</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                  {errors.plan && <p className="text-red-500 text-sm mt-1">{errors.plan}</p>}
                  <p className="mt-2 text-xs text-gray-500">Signup completes only after this plan is paid.</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className={`bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-6 rounded-xl w-full mt-2 ${loading ? "opacity-60 cursor-not-allowed" : ""
                  }`}
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-6 w-6 border-4 border-white border-t-transparent mx-auto" />
                ) : activeTab === "login" ? "Login" : signupPlanId === "become_channel_partner" ? "Sign-up" : "Sign-up & Pay"}
              </button>

              <div className="text-center text-sm text-gray-600 mt-4">
                {activeTab === "login" ? (
                  <>
                    Don&apos;t have an account?{" "}
                    <button type="button" onClick={() => handleTabClick("signup")} className="text-blue-600 font-semibold">
                      Click here to Signup
                    </button>
                  </>
                ) : (
                  <>
                    Already have an account?{" "}
                    <button type="button" onClick={() => handleTabClick("login")} className="text-blue-600 font-semibold">
                      Click here to Login
                    </button>
                  </>
                )}
              </div>

              {/* Tutorial Link */}
              <div className="mt-4 pt-4 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowTrainingChoiceModal(true)}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                  <span>Learn How It Works - View Tutorial</span>
                </button>
              </div>
            </form>
            {/* <CustomerCareCall/> */}
          </div>
        </div>


      </div>
      {/* Richa AI Training Program Information */}
      <div className="w-full mx-auto mt-12 px-4 pb-12">
        <div className="bg-gradient-to-br from-indigo-50 via-white to-fuchsia-50 rounded-2xl p-8 shadow-lg">
          {/* Header */}
          <div className="text-center mb-8">
            <h2 className="text-3xl md:text-4xl font-extrabold text-gray-900 mb-2">
              Richa AI – Complete Generative AI Training Program
            </h2>
            <p className="text-xl text-gray-700 font-semibold mb-1">Learn AI the Smart Way</p>
            <p className="text-sm text-gray-600">
              Powered by Infinity Brains | www.richa.infinitybrains.com
            </p>
          </div>

          {/* Course Overview */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Course Overview</h3>

            <div className="mb-6">
              <h4 className="text-lg font-semibold text-gray-800 mb-3">What This Training Covers:</h4>
              <ul className="space-y-2 text-gray-700">
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Understanding AI and Generative AI fundamentals
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Introduction to Richa AI platform
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Practical use cases and applications
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Hands-on learning and skill development
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Career opportunities and future prospects
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-lg font-semibold text-gray-800 mb-3">Who Should Attend:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-gray-700">
                <div className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  College & university students
                </div>
                <div className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Working professionals (IT, marketing, HR, operations)
                </div>
                <div className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Educators & trainers
                </div>
                <div className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Business owners & freelancers
                </div>
              </div>
            </div>
          </div>

          {/* What is AI */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">What is Artificial Intelligence (AI)?</h3>
            <p className="text-gray-700 mb-4">
              Artificial Intelligence (AI) is technology that enables machines to learn, think, and make decisions like humans.
              It's the science of making computers smart enough to perform tasks that typically require human intelligence.
            </p>

            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Examples of AI in Daily Life:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-gray-700">
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Google Maps navigation and route optimization
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Netflix recommendations based on your preferences
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Chatbots on websites for customer support
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Voice assistants like Siri, Alexa, and Google Assistant
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Email spam filters and auto-correct features
                </div>
              </div>
            </div>

            <p className="text-gray-700 italic">
              <strong>AI vs Human Intelligence:</strong> AI complements human capabilities by processing vast amounts of data quickly,
              while humans provide creativity, empathy, and strategic thinking.
            </p>
          </div>

          {/* Evolution of AI */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Evolution of AI</h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-gray-50 to-gray-100 rounded-lg p-4">
                <h4 className="font-semibold text-gray-800 mb-2">Traditional Software</h4>
                <p className="text-sm text-gray-600">Rule-based programs following fixed instructions</p>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4">
                <h4 className="font-semibold text-gray-800 mb-2">Machine Learning</h4>
                <p className="text-sm text-gray-600">Systems that learn from data and improve over time</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4">
                <h4 className="font-semibold text-gray-800 mb-2">Deep Learning</h4>
                <p className="text-sm text-gray-600">Neural networks that mimic the human brain</p>
              </div>
              <div className="bg-gradient-to-br from-fuchsia-50 to-fuchsia-100 rounded-lg p-4">
                <h4 className="font-semibold text-gray-800 mb-2">Generative AI</h4>
                <p className="text-sm text-gray-600">AI that creates new content - text, images, videos, code</p>
              </div>
            </div>
          </div>

          {/* What is Generative AI */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">What is Generative AI?</h3>
            <p className="text-gray-700 mb-4">
              Generative AI is a type of artificial intelligence that can create new, original content rather than just analyzing
              or processing existing data. It generates text, images, videos, code, and more based on patterns it has learned.
            </p>

            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Types of Generation:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-gray-700">
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  <strong>Text Generation:</strong> Articles, emails, stories, code
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  <strong>Image Generation:</strong> Art, designs, photos
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  <strong>Video Generation:</strong> Animated content, presentations
                </div>
                <div className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  <strong>Code Generation:</strong> Programming code, scripts
                </div>
              </div>
            </div>

            <p className="text-gray-700">
              <strong>Popular Examples:</strong> ChatGPT (text), DALL·E (images), Midjourney (art), GitHub Copilot (code)
            </p>
          </div>

          {/* Introduction to Richa AI */}
          <div className="bg-gradient-to-r from-indigo-50 to-fuchsia-50 rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Introduction to Richa AI</h3>
            <p className="text-gray-700 mb-4">
              <strong>What is Richa AI:</strong> Richa AI is a comprehensive generative AI platform designed specifically for
              Indian users and businesses. It's an intelligent assistant that helps with learning, productivity, content creation,
              and business growth.
            </p>

            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Vision & Purpose</h4>
              <ul className="space-y-2 text-gray-700">
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  To make advanced AI accessible, affordable, and practical for everyone - from students to entrepreneurs
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  <strong>Built for India:</strong> Designed with Indian context, languages, and business needs in mind.
                  Localized solutions for local challenges
                </li>
              </ul>
            </div>

            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-3">Why Richa AI Was Created</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-lg p-4">
                  <h5 className="font-semibold text-red-700 mb-2">Problems with Existing AI Tools</h5>
                  <ul className="space-y-1 text-sm text-gray-700">
                    <li>• High costs and subscription fees</li>
                    <li>• Language barriers and limited localization</li>
                    <li>• Complex interfaces difficult for beginners</li>
                    <li>• Limited focus on practical learning</li>
                  </ul>
                </div>
                <div className="bg-white rounded-lg p-4">
                  <h5 className="font-semibold text-green-700 mb-2">How Richa AI Solves Them</h5>
                  <ul className="space-y-1 text-sm text-gray-700">
                    <li>• Affordable pricing for Indian market</li>
                    <li>• Multi-language support and Indian context</li>
                    <li>• Simple, user-friendly interface</li>
                    <li>• Focus on education and skill development</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-lg p-4 mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-3">How Richa AI Works</h4>
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div className="text-center flex-1 min-w-[150px]">
                  <div className="bg-indigo-100 rounded-lg p-3 mb-2">
                    <strong className="text-indigo-700">Input</strong>
                  </div>
                  <p className="text-sm text-gray-600">Your question or request</p>
                </div>
                <div className="text-2xl text-gray-400">→</div>
                <div className="text-center flex-1 min-w-[150px]">
                  <div className="bg-purple-100 rounded-lg p-3 mb-2">
                    <strong className="text-purple-700">AI Processing</strong>
                  </div>
                  <p className="text-sm text-gray-600">Advanced algorithms analyze</p>
                </div>
                <div className="text-2xl text-gray-400">→</div>
                <div className="text-center flex-1 min-w-[150px]">
                  <div className="bg-fuchsia-100 rounded-lg p-3 mb-2">
                    <strong className="text-fuchsia-700">Output</strong>
                  </div>
                  <p className="text-sm text-gray-600">Intelligent response</p>
                </div>
              </div>
              <p className="text-sm text-gray-600 mt-4 text-center">
                <strong>Data Security & Reliability:</strong> Your data is processed securely with privacy protection.
                Richa AI uses reliable infrastructure to ensure consistent performance.
              </p>
            </div>
          </div>

          {/* Key Features */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Key Features of Richa AI</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4">
                <div className="text-2xl mb-2">💬</div>
                <h4 className="font-semibold text-gray-800 mb-2">Conversational AI</h4>
                <p className="text-sm text-gray-700">Natural language conversations for learning, problem-solving, and assistance</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4">
                <div className="text-2xl mb-2">✍️</div>
                <h4 className="font-semibold text-gray-800 mb-2">Content Creation</h4>
                <p className="text-sm text-gray-700">Generate articles, emails, social media posts, and creative content</p>
              </div>
              <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg p-4">
                <div className="text-2xl mb-2">📚</div>
                <h4 className="font-semibold text-gray-800 mb-2">Learning & Productivity</h4>
                <p className="text-sm text-gray-700">Study assistance, research help, and productivity tools for students and professionals</p>
              </div>
              <div className="bg-gradient-to-br from-fuchsia-50 to-fuchsia-100 rounded-lg p-4">
                <div className="text-2xl mb-2">💼</div>
                <h4 className="font-semibold text-gray-800 mb-2">Business & Career</h4>
                <p className="text-sm text-gray-700">Business strategy, marketing ideas, career guidance, and professional development</p>
              </div>
            </div>
          </div>

          {/* Use Cases */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Use Cases of Richa AI</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="text-2xl mb-2">👨‍🎓</div>
                <h4 className="font-semibold text-gray-800 mb-2">For Students</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Homework help and study assistance</li>
                  <li>• Essay and assignment writing</li>
                  <li>• Exam preparation and practice</li>
                  <li>• Research and information gathering</li>
                  <li>• Learning new concepts</li>
                </ul>
              </div>
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="text-2xl mb-2">💼</div>
                <h4 className="font-semibold text-gray-800 mb-2">For Working Professionals</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Email drafting and communication</li>
                  <li>• Report writing and documentation</li>
                  <li>• Data analysis and insights</li>
                  <li>• Presentation creation</li>
                  <li>• Skill development and upskilling</li>
                </ul>
              </div>
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="text-2xl mb-2">👩‍🏫</div>
                <h4 className="font-semibold text-gray-800 mb-2">For Teachers & Trainers</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Lesson plan creation</li>
                  <li>• Educational content development</li>
                  <li>• Assessment and quiz generation</li>
                  <li>• Student feedback and evaluation</li>
                  <li>• Teaching material preparation</li>
                </ul>
              </div>
              <div className="border border-gray-200 rounded-lg p-4">
                <div className="text-2xl mb-2">🚀</div>
                <h4 className="font-semibold text-gray-800 mb-2">For Entrepreneurs & Startups</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Business plan development</li>
                  <li>• Marketing content creation</li>
                  <li>• Customer communication</li>
                  <li>• Market research and analysis</li>
                  <li>• Productivity and automation</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Why Learn Richa AI */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Why Students Should Learn Richa AI</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4">
                <div className="text-xl mb-2">🎯</div>
                <h4 className="font-semibold text-gray-800 mb-2">Skill Development</h4>
                <p className="text-sm text-gray-700">Build future-ready skills that employers value. AI literacy is becoming essential in every field.</p>
              </div>
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4">
                <div className="text-xl mb-2">💼</div>
                <h4 className="font-semibold text-gray-800 mb-2">Career Readiness</h4>
                <p className="text-sm text-gray-700">Stand out in job applications. AI skills give you a competitive edge in the job market.</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4">
                <div className="text-xl mb-2">⚡</div>
                <h4 className="font-semibold text-gray-800 mb-2">Productivity Improvement</h4>
                <p className="text-sm text-gray-700">Complete assignments faster, learn more effectively, and manage time better with AI assistance.</p>
              </div>
              <div className="bg-gradient-to-br from-fuchsia-50 to-fuchsia-100 rounded-lg p-4">
                <div className="text-xl mb-2">🔮</div>
                <h4 className="font-semibold text-gray-800 mb-2">Future Job Relevance</h4>
                <p className="text-sm text-gray-700">AI is transforming industries. Learning AI now prepares you for tomorrow's job market.</p>
              </div>
            </div>

            <h3 className="text-2xl font-bold text-gray-900 mb-4 mt-6">Why Working Professionals Need Richa AI</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg p-4">
                <div className="text-xl mb-2">⏱️</div>
                <h4 className="font-semibold text-gray-800 mb-2">Time-Saving</h4>
                <p className="text-sm text-gray-700">Automate repetitive tasks, draft emails faster, and focus on high-value work that matters.</p>
              </div>
              <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg p-4">
                <div className="text-xl mb-2">🧠</div>
                <h4 className="font-semibold text-gray-800 mb-2">Smart Decision-Making</h4>
                <p className="text-sm text-gray-700">Get data-driven insights and analysis to make better business decisions quickly.</p>
              </div>
              <div className="bg-gradient-to-br from-teal-50 to-teal-100 rounded-lg p-4">
                <div className="text-xl mb-2">📈</div>
                <h4 className="font-semibold text-gray-800 mb-2">Upskilling & Reskilling</h4>
                <p className="text-sm text-gray-700">Stay relevant in your career by learning AI tools and adapting to technological changes.</p>
              </div>
              <div className="bg-gradient-to-br from-pink-50 to-pink-100 rounded-lg p-4">
                <div className="text-xl mb-2">🏆</div>
                <h4 className="font-semibold text-gray-800 mb-2">Competitive Advantage</h4>
                <p className="text-sm text-gray-700">Use AI to outperform competitors, deliver better results, and advance your career faster.</p>
              </div>
            </div>
          </div>

          {/* Richa AI for Businesses */}
          <div className="bg-gradient-to-r from-indigo-50 to-fuchsia-50 rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Richa AI for Businesses & Startups</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-lg p-4">
                <div className="text-xl mb-2">📢</div>
                <h4 className="font-semibold text-gray-800 mb-2">Marketing & Content</h4>
                <p className="text-sm text-gray-700">Create engaging social media posts, blog articles, and marketing campaigns without hiring expensive agencies.</p>
              </div>
              <div className="bg-white rounded-lg p-4">
                <div className="text-xl mb-2">💬</div>
                <h4 className="font-semibold text-gray-800 mb-2">Customer Support</h4>
                <p className="text-sm text-gray-700">Provide 24/7 customer assistance, answer queries instantly, and improve customer satisfaction.</p>
              </div>
              <div className="bg-white rounded-lg p-4">
                <div className="text-xl mb-2">⚙️</div>
                <h4 className="font-semibold text-gray-800 mb-2">Operations & Automation</h4>
                <p className="text-sm text-gray-700">Automate routine tasks, streamline workflows, and reduce manual work for your team.</p>
              </div>
              <div className="bg-white rounded-lg p-4">
                <div className="text-xl mb-2">💰</div>
                <h4 className="font-semibold text-gray-800 mb-2">Cost Efficiency</h4>
                <p className="text-sm text-gray-700">Reduce operational costs, minimize hiring needs, and maximize ROI with AI-powered solutions.</p>
              </div>
            </div>
          </div>

          {/* Course Modules */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Learning Richa AI – Course Modules</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="border-2 border-indigo-200 rounded-lg p-4 bg-indigo-50">
                <div className="text-2xl mb-2">📚</div>
                <h4 className="font-semibold text-gray-800 mb-2">Module 1: Basics</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Understanding AI fundamentals</li>
                  <li>• Introduction to Richa AI platform</li>
                  <li>• Setting up your account</li>
                  <li>• Navigating the interface</li>
                </ul>
              </div>
              <div className="border-2 border-purple-200 rounded-lg p-4 bg-purple-50">
                <div className="text-2xl mb-2">🖐️</div>
                <h4 className="font-semibold text-gray-800 mb-2">Module 2: Hands-on Usage</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Creating your first AI conversation</li>
                  <li>• Using different features</li>
                  <li>• Best practices and tips</li>
                  <li>• Common use cases</li>
                </ul>
              </div>
              <div className="border-2 border-fuchsia-200 rounded-lg p-4 bg-fuchsia-50">
                <div className="text-2xl mb-2">💡</div>
                <h4 className="font-semibold text-gray-800 mb-2">Module 3: Prompting Skills</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Writing effective prompts</li>
                  <li>• Getting better results</li>
                  <li>• Advanced techniques</li>
                  <li>• Optimizing outputs</li>
                </ul>
              </div>
              <div className="border-2 border-teal-200 rounded-lg p-4 bg-teal-50">
                <div className="text-2xl mb-2">🌍</div>
                <h4 className="font-semibold text-gray-800 mb-2">Module 4: Real-world Applications</h4>
                <ul className="text-sm text-gray-700 space-y-1">
                  <li>• Academic projects and assignments</li>
                  <li>• Business and professional tasks</li>
                  <li>• Creative content creation</li>
                  <li>• Problem-solving scenarios</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Career Opportunities */}
          <div className="bg-white rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Career Opportunities After Learning Richa AI</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4">
                <div className="text-xl mb-2">🤖</div>
                <h4 className="font-semibold text-gray-800 mb-2">AI-Powered Roles</h4>
                <p className="text-sm text-gray-700">AI Specialist, Prompt Engineer, AI Content Creator, AI Consultant roles in various industries</p>
              </div>
              <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4">
                <div className="text-xl mb-2">💼</div>
                <h4 className="font-semibold text-gray-800 mb-2">Freelancing & Consulting</h4>
                <p className="text-sm text-gray-700">Offer AI services, content creation, and consulting to businesses as a freelancer</p>
              </div>
              <div className="bg-gradient-to-br from-fuchsia-50 to-fuchsia-100 rounded-lg p-4">
                <div className="text-xl mb-2">🚀</div>
                <h4 className="font-semibold text-gray-800 mb-2">Entrepreneurship</h4>
                <p className="text-sm text-gray-700">Start your own AI-powered business, create AI tools, or build AI-based solutions</p>
              </div>
              <div className="bg-gradient-to-br from-indigo-50 to-indigo-100 rounded-lg p-4">
                <div className="text-xl mb-2">📈</div>
                <h4 className="font-semibold text-gray-800 mb-2">Corporate Growth</h4>
                <p className="text-sm text-gray-700">Advance in your current role by leveraging AI skills, leading to promotions and better opportunities</p>
              </div>
            </div>
          </div>

          {/* Certification */}
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl p-6 mb-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Certification & Assessment</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">🎓</div>
                <h4 className="font-semibold text-gray-800 mb-2">Course Completion Certificate</h4>
                <p className="text-sm text-gray-700">Receive a recognized certificate upon completing the training program</p>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">✅</div>
                <h4 className="font-semibold text-gray-800 mb-2">Skill Validation</h4>
                <p className="text-sm text-gray-700">Validate your AI skills through assessments and practical exercises</p>
              </div>
              <div className="bg-white rounded-lg p-4 text-center">
                <div className="text-2xl mb-2">💼</div>
                <h4 className="font-semibold text-gray-800 mb-2">Resume & LinkedIn Value</h4>
                <p className="text-sm text-gray-700">Add certification to your resume and LinkedIn profile to showcase your AI expertise</p>
              </div>
            </div>
          </div>

          {/* Course Summary */}
          <div className="bg-gradient-to-br from-indigo-50 via-white to-fuchsia-50 rounded-xl p-6 shadow-sm">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Course Summary & Key Takeaways</h3>

            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-2">What You Learned:</h4>
              <ul className="space-y-1 text-gray-700">
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Fundamentals of AI and Generative AI
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Introduction to Richa AI platform and features
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Practical use cases for students, professionals, and businesses
                </li>
                <li className="flex items-start">
                  <span className="text-indigo-600 mr-2">•</span>
                  Career opportunities and future prospects
                </li>
              </ul>
            </div>

            <div className="mb-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Why Richa AI Matters:</h4>
              <ul className="space-y-1 text-gray-700">
                <li className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Affordable and accessible AI for everyone
                </li>
                <li className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Designed specifically for Indian users
                </li>
                <li className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Focus on education and skill development
                </li>
                <li className="flex items-start">
                  <span className="text-fuchsia-600 mr-2">•</span>
                  Practical tool for real-world applications
                </li>
              </ul>
            </div>

            <div className="bg-white rounded-lg p-4">
              <h4 className="text-lg font-semibold text-gray-800 mb-2">Next Steps:</h4>
              <ul className="space-y-1 text-gray-700">
                <li className="flex items-start">
                  <span className="text-green-600 mr-2">•</span>
                  Start using Richa AI for your daily tasks
                </li>
                <li className="flex items-start">
                  <span className="text-green-600 mr-2">•</span>
                  Practice with different features and use cases
                </li>
                <li className="flex items-start">
                  <span className="text-green-600 mr-2">•</span>
                  Complete the exam to get certified
                </li>
                <li className="flex items-start">
                  <span className="text-green-600 mr-2">•</span>
                  Share your learning with others
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <CouponCheckoutModal
        open={couponModalOpen}
        originalTotal={couponOriginalTotal}
        onProceed={proceedSignupPayment}
        onClose={() => {
          setCouponModalOpen(false);
          pendingSignupPayRef.current = null;
          clearUnpaidSignupSession();
          toast.error("Payment is required to complete Richa signup.");
        }}
      />
    </>
  );
}
