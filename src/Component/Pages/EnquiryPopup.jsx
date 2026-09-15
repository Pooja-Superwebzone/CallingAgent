import React, { useEffect, useState } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import EnquiryForm from "./EnquiryForm";
import {
  EMPTY_ENQUIRY_FORM,
  hasEnquiryAuthHistory,
  markUserHasAuthenticated,
  submitEnquiry,
  validateEnquiryForm,
} from "./enquiryShared";

const ENQUIRY_DELAY_MS = 60_000;
const ENQUIRY_SEEN_KEY = "richa_enquiry_popup_done";

function hasAuthToken() {
  const cookieToken = Cookies.get("CallingAgent") || Cookies.get("token");
  if (cookieToken) return true;

  try {
    if (localStorage.getItem("ibcrmtoken") || localStorage.getItem("signup_token")) {
      return true;
    }
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith("plan_token_")) return true;
    }
  } catch {
    // ignore storage errors
  }

  return false;
}

function isGuestUser() {
  if (hasEnquiryAuthHistory()) return false;
  if (hasAuthToken()) {
    markUserHasAuthenticated();
    return false;
  }
  return true;
}

function wasEnquiryHandled() {
  try {
    return sessionStorage.getItem(ENQUIRY_SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markEnquiryHandled() {
  try {
    sessionStorage.setItem(ENQUIRY_SEEN_KEY, "1");
  } catch {
    // ignore storage errors
  }
}

export default function EnquiryPopup({ blocked = false }) {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY_ENQUIRY_FORM);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!isGuestUser() || wasEnquiryHandled()) return undefined;

    const timer = window.setTimeout(() => setReady(true), ENQUIRY_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready || blocked || !isGuestUser() || wasEnquiryHandled()) {
      setOpen(false);
      return undefined;
    }

    setOpen(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [ready, blocked]);

  const closePopup = () => {
    markEnquiryHandled();
    setOpen(false);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = validateEnquiryForm(form);
    setErrors(next);
    if (Object.keys(next).length) return;

    setSubmitting(true);
    try {
      await submitEnquiry(form);
      toast.success("Enquiry sent successfully");
      markEnquiryHandled();
      setOpen(false);
      setForm(EMPTY_ENQUIRY_FORM);
    } catch (err) {
      toast.error(err?.message || "Failed to send enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[55] flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="enquiry-popup-title"
    >
      <button
        type="button"
        aria-label="Close enquiry overlay"
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
        onClick={closePopup}
      />

      <div className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-white/70 bg-white shadow-2xl shadow-indigo-200/50 animate-pop-in">
        <div className="pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full bg-fuchsia-200/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-indigo-200/70 blur-3xl" />
        <div className="h-1.5 w-full shrink-0 bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-cyan-500" />

        <div className="relative min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
          <button
            type="button"
            aria-label="Close enquiry form"
            onClick={closePopup}
            className="absolute right-3 top-3 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
          >
            ✕
          </button>

          <div className="pr-10">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Guest enquiry
            </span>
            <h2
              id="enquiry-popup-title"
              className="mt-2.5 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.7rem]"
            >
              Richa would Love to Help Your Business Come to AI
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Share a few details and our team will reach out shortly.
            </p>
          </div>

          <div className="mt-5">
            <EnquiryForm
              idPrefix="enquiry-popup"
              form={form}
              errors={errors}
              onChange={handleChange}
              onSubmit={handleSubmit}
              submitting={submitting}
              extraActions={
                <button
                  type="button"
                  onClick={closePopup}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Maybe later
                </button>
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
