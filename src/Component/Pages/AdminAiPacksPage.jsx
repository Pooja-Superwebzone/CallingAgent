import React, { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import { toast } from "react-hot-toast";
import { listAdminAiPackCustomers } from "../../api/aiPackApi";

const INCLUDED_CUSTOMERS = 10;

const formatInr = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const asaOf = (row) => row?.asa || row?.channel_partner || row?.partner || {};

const customersOf = (row) => {
  if (Array.isArray(row?.customers)) return row.customers;
  if (Array.isArray(row?.ai_pack_customers)) return row.ai_pack_customers;
  return [];
};

export default function AdminAiPacksPage() {
  const role = String(Cookies.get("role") || "").trim().toLowerCase();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (role !== "admin") {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      try {
        const data = await listAdminAiPackCustomers();
        if (active) setRows(Array.isArray(data) ? data : []);
      } catch (error) {
        const message = error?.response?.data?.message || error?.message || "Could not load AI Pack customers.";
        toast.error(message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [role]);

  const grouped = useMemo(() => {
    const buckets = new Map();
    rows.forEach((row) => {
      const nested = customersOf(row);
      if (nested.length || row?.asa || row?.channel_partner) {
        const asa = asaOf(row);
        const key = String(asa.id || asa.email || row.channel_partner_id || row.id);
        buckets.set(key, {
          asa: {
            id: asa.id || row.channel_partner_id,
            name: asa.name || row.asa_name || "ASA",
            email: asa.email || row.asa_email || "",
            contact_no: asa.contact_no || row.asa_contact_no || "",
          },
          customers: nested,
        });
        return;
      }
      const key = String(row.channel_partner_id || row.asa_id || row.asa_email || "unknown");
      const current = buckets.get(key) || {
        asa: {
          id: row.channel_partner_id || row.asa_id,
          name: row.asa_name || row.channel_partner_name || "ASA",
          email: row.asa_email || row.channel_partner_email || "",
          contact_no: row.asa_contact_no || "",
        },
        customers: [],
      };
      current.customers.push(row);
      buckets.set(key, current);
    });
    return Array.from(buckets.values());
  }, [rows]);

  const visible = grouped.filter((group) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    const asaText = `${group.asa.name} ${group.asa.email} ${group.asa.contact_no}`.toLowerCase();
    if (asaText.includes(q)) return true;
    return group.customers.some((customer) =>
      `${customer.name || ""} ${customer.email || ""} ${customer.contact_no || ""}`.toLowerCase().includes(q)
    );
  });

  if (role !== "admin") {
    return <div className="p-6 text-slate-600">AI Packs is available for admin accounts.</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Admin</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">AI Packs</h1>
        <p className="mt-1 text-sm text-slate-600">
          Customers added by each ASA. The first 10 are included. Extra customers are charged from the slab.
        </p>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search ASA or customer"
          className="mt-4 w-full max-w-md rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        />

        {loading ? (
          <p className="mt-6 text-sm text-slate-500">Loading AI Packs...</p>
        ) : visible.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No AI Pack customers yet.</p>
        ) : (
          <div className="mt-6 space-y-5">
            {visible.map((group) => {
              const extra = Math.max(0, group.customers.length - INCLUDED_CUSTOMERS);
              const collected = group.customers.reduce(
                (sum, customer) => sum + Number(customer.payable_amount || customer.amount || 0),
                0
              );
              return (
                <section key={group.asa.id || group.asa.email} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">{group.asa.name}</h2>
                      <p className="text-sm text-slate-600">
                        {group.asa.email || "No email"} {group.asa.contact_no ? `· ${group.asa.contact_no}` : ""}
                      </p>
                    </div>
                    <div className="text-sm text-slate-700">
                      <p>{group.customers.length} customers</p>
                      <p>{extra} extra · {formatInr(collected)} collected</p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                        <tr>
                          <th className="px-4 py-3">#</th>
                          <th className="px-4 py-3">Business</th>
                          <th className="px-4 py-3">Email</th>
                          <th className="px-4 py-3">Contact</th>
                          <th className="px-4 py-3">Location</th>
                          <th className="px-4 py-3">Charge</th>
                        </tr>
                      </thead>
                      <tbody>
                        {group.customers.map((customer, index) => {
                          const number = index + 1;
                          const paid = Number(customer.payable_amount || customer.amount || 0);
                          return (
                            <tr key={customer.id || customer.email || number} className="border-t border-slate-100">
                              <td className="px-4 py-3">{number}</td>
                              <td className="px-4 py-3 font-medium text-slate-800">{customer.name || "—"}</td>
                              <td className="px-4 py-3 text-slate-600">{customer.email || "—"}</td>
                              <td className="px-4 py-3 text-slate-600">{customer.contact_no || "—"}</td>
                              <td className="px-4 py-3 text-slate-600">{customer.location || "—"}</td>
                              <td className="px-4 py-3 text-slate-700">{number <= INCLUDED_CUSTOMERS ? "Included" : formatInr(paid)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
