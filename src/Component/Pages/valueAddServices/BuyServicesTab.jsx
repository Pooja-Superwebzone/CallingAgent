import React, { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import { toast } from "react-hot-toast";
import service from "../../../api/axios";
import { createPaymentOrder, PENDING_VALUE_ADD_SERVICE_KEY } from "../../../api/payment";
import {
  getValueAddServices,
  isValueAddServicePaid,
  updateValueAddPaymentStatus,
} from "../../../api/valueAddServicesApi";

const PER_PAGE = 15;

function formatINR(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount) || 0);
}

function formatDate(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(d);
}

export default function BuyServicesTab() {
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [payingId, setPayingId] = useState("");
  const [profileDetails, setProfileDetails] = useState({
    userId: "",
    name: "",
    email: "",
    phoneNumber: "",
  });

  const load = useCallback(async (nextPage = 1) => {
    setLoading(true);
    try {
      const res = await getValueAddServices({ page: nextPage, perPage: PER_PAGE });
      setRows(Array.isArray(res.rows) ? res.rows : []);
      setPage(res.currentPage || nextPage);
      setLastPage(res.lastPage || 1);
      setTotal(res.total || 0);
    } catch (e) {
      toast.error(e?.message || "Failed to load services");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page);
  }, [load, page]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.Cashfree && !window.cashfree) {
      window.cashfree = window.Cashfree({ mode: "production" });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadProfile = async () => {
      try {
        const res = await service.get("Profile", {
          headers: { Authorization: `Bearer ${Cookies.get("CallingAgent")}` },
        });
        if (cancelled) return;
        const profile = res?.data?.data || {};
        setProfileDetails({
          userId: profile?.id ?? profile?.user_id ?? "",
          name:
            profile?.name ||
            profile?.emp_name ||
            profile?.full_name ||
            Cookies.get("name") ||
            "Customer",
          email: profile?.email || Cookies.get("email") || "",
          phoneNumber:
            profile?.contact_no ||
            profile?.customer_care_head_no ||
            Cookies.get("contact_no") ||
            "",
        });
      } catch {
        setProfileDetails((p) => ({
          ...p,
          email: Cookies.get("email") || p.email,
          phoneNumber: Cookies.get("contact_no") || p.phoneNumber,
        }));
      }
    };
    loadProfile();
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePay = async (row) => {
    const serviceId = row?.id;
    const payableAmount = Number(row?.total_amount);
    if (!serviceId) {
      toast.error("Service id is missing.");
      return;
    }
    if (!Number.isFinite(payableAmount) || payableAmount <= 0) {
      toast.error("Invalid total amount.");
      return;
    }

    const customerEmail = profileDetails.email || Cookies.get("email") || "";
    if (!customerEmail) {
      toast.error("Your email was not found. Please log in again.");
      return;
    }
    const customerPhone = profileDetails.phoneNumber || Cookies.get("contact_no") || "";
    if (!customerPhone) {
      toast.error("Your phone number was not found. Please update your profile.");
      return;
    }

    if (!window.cashfree && window.Cashfree) {
      window.cashfree = window.Cashfree({ mode: "production" });
    }
    if (!window.cashfree) {
      toast.error("Payment gateway is not ready yet. Please refresh and try again.");
      return;
    }

    const customerName = profileDetails.name || "Customer";
    const tag = String(row?.tag || "Value added service");

    setPayingId(String(serviceId));
    try {
      const response = await createPaymentOrder({
        name: customerName,
        email: customerEmail,
        phoneNumber: customerPhone,
        totalPayment: payableAmount.toFixed(2),
        orderDesc: `Value Added Service - ${tag} (#${serviceId})`,
      });

      const paymentSessionId = response?.payment_id || "";
      if (!paymentSessionId) {
        throw new Error("Payment session id was not returned from create order API.");
      }

      sessionStorage.setItem(
        PENDING_VALUE_ADD_SERVICE_KEY,
        JSON.stringify({
          type: "value_add_service",
          serviceId,
          tag,
          email: customerEmail,
          userId: profileDetails.userId,
          payableAmount,
          paymentReference: paymentSessionId,
        })
      );

      const result = await window.cashfree.checkout({
        paymentSessionId,
        redirectTarget: "_self",
      });

      if (result?.error) {
        throw new Error(result.error?.message || "Payment failed.");
      }

      const isPaymentSuccessful =
        result?.paymentDetails ||
        result?.order?.order_status === "PAID" ||
        result?.transaction?.txStatus === "SUCCESS";

      if (!isPaymentSuccessful) {
        if (result?.redirect) return;
        throw new Error("Payment was not completed.");
      }

      await updateValueAddPaymentStatus({
        id: serviceId,
        paymentStatus: 1,
      });

      sessionStorage.removeItem(PENDING_VALUE_ADD_SERVICE_KEY);
      toast.success("Payment successful!");
      await load(page);
    } catch (err) {
      sessionStorage.removeItem(PENDING_VALUE_ADD_SERVICE_KEY);
      const rawMessage = err?.message || "Payment failed. Please try again.";
      const message =
        rawMessage.includes("Cashfree env vars are missing") ||
        rawMessage.includes("VITE_CASHFREE")
          ? "Payment is not configured. Set VITE_CASHFREE_APP_ID and VITE_CASHFREE_SECRET_KEY in .env and restart the dev server."
          : rawMessage;
      toast.error(message);
    } finally {
      setPayingId("");
    }
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {total ? `${total} service${total === 1 ? "" : "s"}` : "Your assigned value added services"}
        </p>
        <button
          type="button"
          onClick={() => load(page)}
          disabled={loading}
          className="rounded-xl bg-gray-200 px-4 py-2 text-sm font-semibold hover:bg-gray-300 disabled:opacity-60"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200">
        <table className="min-w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">ID</th>
              <th className="px-4 py-3 font-semibold">Tag</th>
              <th className="px-4 py-3 font-semibold">Amount</th>
              <th className="px-4 py-3 font-semibold">GST</th>
              <th className="px-4 py-3 font-semibold">Total</th>
              <th className="px-4 py-3 font-semibold">Payment</th>
              <th className="px-4 py-3 font-semibold">Created</th>
              <th className="px-4 py-3 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  Loading…
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No services found
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => {
                const paid = isValueAddServicePaid(r);
                const id = r?.id ?? idx;
                const isPaying = String(payingId) === String(id);
                return (
                  <tr key={String(id)} className="border-t border-slate-100 text-slate-800">
                    <td className="px-4 py-3">{r?.id ?? "-"}</td>
                    <td className="px-4 py-3">{r?.tag ?? "-"}</td>
                    <td className="px-4 py-3">{formatINR(r?.amount)}</td>
                    <td className="px-4 py-3">{formatINR(r?.gst)}</td>
                    <td className="px-4 py-3 font-semibold">{formatINR(r?.total_amount)}</td>
                    <td className="px-4 py-3">
                      {paid ? (
                        <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                          Paid
                        </span>
                      ) : (
                        <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                          Unpaid
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">{formatDate(r?.created_at ?? r?.createdAt)}</td>
                    <td className="px-4 py-3">
                      {paid ? (
                        <span className="text-xs font-semibold text-emerald-700">Paid</span>
                      ) : (
                        <button
                          type="button"
                          disabled={!!payingId}
                          onClick={() => handlePay(r)}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isPaying ? "Processing..." : "Pay"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {lastPage > 1 ? (
        <div className="mt-4 flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Previous
          </button>
          <span className="text-sm text-slate-600">
            Page {page} of {lastPage}
          </span>
          <button
            type="button"
            disabled={page >= lastPage || loading}
            onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm disabled:opacity-50"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}
