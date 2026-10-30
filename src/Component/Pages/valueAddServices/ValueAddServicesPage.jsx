import React from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { isAdminUser, isParagAdmin } from "../assignedNumbers/AssignedNumbersPage";
import AssignServiceTab from "./AssignServiceTab";
import BuyServicesTab from "./BuyServicesTab";

export default function ValueAddServicesPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const paragAdmin = isParagAdmin();

  if (!isAdminUser()) {
    return <Navigate to="/agents_page" replace />;
  }

  const activeTab =
    location.pathname === "/settings/buy-services" ? "buy" : "assign";

  if (!paragAdmin && activeTab === "assign") {
    return <Navigate to="/settings/buy-services" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-100 px-3 py-4 sm:px-4 sm:py-6">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5">
          <h2 className="text-[24px] font-bold tracking-tight text-gray-700 sm:text-3xl">
            Value Added Services
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {paragAdmin
              ? "Select a user, add a tag and amount. GST is calculated automatically."
              : "Services assigned to your account."}
          </p>
        </div>

        <div className="mb-6 flex gap-2 border-b border-slate-200">
          {paragAdmin ? (
            <button
              type="button"
              onClick={() => navigate("/settings/value-add-services")}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition ${
                activeTab === "assign"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Value Added Services
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/settings/buy-services")}
              className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition ${
                activeTab === "buy"
                  ? "border-slate-900 text-slate-900"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Buy Services
            </button>
          )}
        </div>

        <div className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          {paragAdmin && activeTab === "assign" ? <AssignServiceTab /> : null}
          {!paragAdmin && activeTab === "buy" ? <BuyServicesTab /> : null}
        </div>
      </div>
    </div>
  );
}
