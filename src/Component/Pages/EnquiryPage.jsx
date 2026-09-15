import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import EnquiryForm from "./EnquiryForm";
import {
  EMPTY_ENQUIRY_FORM,
  submitEnquiry,
  validateEnquiryForm,
} from "./enquiryShared";

export default function EnquiryPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY_ENQUIRY_FORM);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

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
      setForm(EMPTY_ENQUIRY_FORM);
      setSent(true);
    } catch (err) {
      toast.error(err?.message || "Failed to send enquiry. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-gradient-to-b from-white to-slate-50 text-slate-900">
      <div className="pointer-events-none absolute -top-24 -left-24 h-[28rem] w-[28rem] rounded-full bg-indigo-100 opacity-50 blur-3xl" />
      <div className="pointer-events-none absolute top-48 -right-24 h-[24rem] w-[24rem] rounded-full bg-fuchsia-100 opacity-50 blur-3xl" />

      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/80 backdrop-blur">
        <nav className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={() => navigate("/")}
            className="flex items-center gap-3 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-fuchsia-500 text-white font-bold">
              AI
            </div>
            <span className="text-lg font-semibold">Richa AI</span>
          </button>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => navigate("/contact-us")}
              className="hidden rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:inline-flex"
            >
              Contact
            </button>
            <button
              type="button"
              onClick={() => navigate("/login?tab=login")}
              className="hidden rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 sm:inline-flex"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => navigate("/login?tab=signup")}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            >
              Signup
            </button>
          </div>
        </nav>
      </header>

      <main className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-12 lg:py-16">
        <div className="grid items-start gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
          <div className="animate-fade-up">
            <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Enquiry
            </span>
            <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:text-5xl">
              Tell us how{" "}
              <span className="bg-gradient-to-r from-indigo-700 via-fuchsia-600 to-cyan-600 bg-clip-text text-transparent">
                Richa
              </span>{" "}
              can help
            </h1>
            <p className="mt-4 max-w-xl text-base text-slate-600 sm:text-lg">
              Share your details and our team will reach out shortly. Same enquiry used on the homepage popup.
            </p>
            <ul className="mt-6 space-y-2 text-sm text-slate-600 sm:text-base">
              <li>Name, email, contact number, and state</li>
              <li>Works on mobile, tablet, and desktop</li>
              <li>Saved as an enquiry with our team</li>
            </ul>
          </div>

          <div className="relative animate-fade-up anim-delay-150">
            <div className="absolute -inset-2 rounded-3xl bg-gradient-to-r from-indigo-200 to-fuchsia-200 opacity-70 blur-2xl" />
            <div className="relative overflow-hidden rounded-3xl border border-white/70 bg-white p-5 shadow-2xl shadow-indigo-200/40 sm:p-7">
              <div className="h-1.5 w-full rounded-full bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-cyan-500" />
              {sent ? (
                <div className="py-8 text-center sm:py-10">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-lg font-bold text-emerald-600">
                    ✓
                  </div>
                  <h2 className="mt-4 text-xl font-extrabold text-slate-900">Enquiry sent</h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Thanks. Our team will contact you soon.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSent(false)}
                    className="mt-6 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    Send another enquiry
                  </button>
                </div>
              ) : (
                <div className="pt-5">
                  <h2 className="text-xl font-extrabold text-slate-900 sm:text-2xl">Enquiry form</h2>
                  <p className="mt-1 text-sm text-slate-600">All fields are required.</p>
                  <div className="mt-5">
                    <EnquiryForm
                      idPrefix="enquiry-page"
                      form={form}
                      errors={errors}
                      onChange={handleChange}
                      onSubmit={handleSubmit}
                      submitting={submitting}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
