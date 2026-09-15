import React from "react";
import { enquiryInputClass, INDIAN_STATES } from "./enquiryShared";

export default function EnquiryForm({
  idPrefix = "enquiry",
  form,
  errors,
  onChange,
  onSubmit,
  submitting,
  submitLabel = "Send enquiry",
  extraActions = null,
}) {
  return (
    <form className="space-y-3.5" onSubmit={onSubmit}>
      <div>
        <label htmlFor={`${idPrefix}-name`} className="text-sm font-semibold text-slate-700">
          Name
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          type="text"
          value={form.name}
          onChange={onChange}
          placeholder="Your full name"
          autoComplete="name"
          className={enquiryInputClass(!!errors.name)}
        />
        {errors.name ? <p className="mt-1 text-xs text-rose-600">{errors.name}</p> : null}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-email`} className="text-sm font-semibold text-slate-700">
          Email
        </label>
        <input
          id={`${idPrefix}-email`}
          name="email"
          type="email"
          value={form.email}
          onChange={onChange}
          placeholder="you@example.com"
          autoComplete="email"
          className={enquiryInputClass(!!errors.email)}
        />
        {errors.email ? <p className="mt-1 text-xs text-rose-600">{errors.email}</p> : null}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-contact`} className="text-sm font-semibold text-slate-700">
          Contact number
        </label>
        <input
          id={`${idPrefix}-contact`}
          name="contact"
          type="tel"
          inputMode="numeric"
          value={form.contact}
          onChange={onChange}
          placeholder="10-digit mobile number"
          autoComplete="tel"
          className={enquiryInputClass(!!errors.contact)}
        />
        {errors.contact ? <p className="mt-1 text-xs text-rose-600">{errors.contact}</p> : null}
      </div>

      <div>
        <label htmlFor={`${idPrefix}-location`} className="text-sm font-semibold text-slate-700">
          State
        </label>
        <select
          id={`${idPrefix}-location`}
          name="location"
          value={form.location}
          onChange={onChange}
          className={`${enquiryInputClass(!!errors.location)} ${
            form.location ? "text-slate-900" : "text-slate-400"
          }`}
        >
          <option value="">Select state</option>
          {INDIAN_STATES.map((state) => (
            <option key={state} value={state} className="text-slate-900">
              {state}
            </option>
          ))}
        </select>
        {errors.location ? <p className="mt-1 text-xs text-rose-600">{errors.location}</p> : null}
      </div>

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:items-center sm:justify-end">
        {extraActions}
        <button
          type="submit"
          disabled={submitting}
          className="rounded-xl bg-gradient-to-r from-indigo-600 to-fuchsia-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-200/70 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? "Sending..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
