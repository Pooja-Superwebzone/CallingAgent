
import React, { useState, useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { getAgents, getAgentsCategory, runOmniFlow, runOmniFlowComplete } from "../../hooks/useAuth";
import { resolvePlivoKeyword, startPlivoCallAndLog } from "../../api/plivoCall";
import * as XLSX from "xlsx";
import Cookies from "js-cookie";
import service from "../../api/axios";
import { PhoneNumberUtil, PhoneNumberFormat } from "google-libphonenumber";

const FROM_NUMBER_ID = "3007";
const BULK_CALL_DELAY_MS = 2000;
// Static values for "Need Assistant & create agent" popup
const QUICK_ASSIST_AGENT_ID = "155287";
const QUICK_ASSIST_FROM_NUMBER_ID = "3007";
const OMNI_LOGS_ENDPOINT = "omni/calls/logs";

export default function CreateAgentSendPage() {
  const navigate = useNavigate();

  const phoneUtil = PhoneNumberUtil.getInstance();
  const PNF = PhoneNumberFormat;

  const [agents, setAgents] = useState([]);
  const [selectedAgentId, setSelectedAgentId] = useState("");

  const [needAssistant, setNeedAssistant] = useState(false);
  const [assistantAgents, setAssistantAgents] = useState([]);
  const [assistantFetching, setAssistantFetching] = useState(false);
  const [selectedAssistantAgentId, setSelectedAssistantAgentId] = useState("");

  // quick assistant popup (number only)
  const [showQuickAssist, setShowQuickAssist] = useState(false);
  const [quickCountryCode, setQuickCountryCode] = useState("IN");
  const [quickMobile, setQuickMobile] = useState("");
  const [quickSubmitting, setQuickSubmitting] = useState(false);
  const [quickStatusText, setQuickStatusText] = useState("");
  const [quickHangupDetected, setQuickHangupDetected] = useState(false);
  const [quickAgentCountdown, setQuickAgentCountdown] = useState(0); // seconds
  const [countries, setCountries] = useState([]);
  const [countryCode, setCountryCode] = useState("IN"); 
  const [mobile, setMobile] = useState("");
  const [error, setError] = useState("");
  const [fetching, setFetching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadedNumbers, setUploadedNumbers] = useState([]);
  const [fileError, setFileError] = useState("");
  const fileInputRef = useRef(null);

  // quick assist polling timers
  const quickAssistTimeoutRef = useRef(null);
  const quickAssistIntervalRef = useRef(null);
  const quickAssistCountdownRef = useRef(null);

  useEffect(() => {
    return () => {
      if (quickAssistTimeoutRef.current) clearTimeout(quickAssistTimeoutRef.current);
      if (quickAssistIntervalRef.current) clearInterval(quickAssistIntervalRef.current);
      if (quickAssistCountdownRef.current) clearInterval(quickAssistCountdownRef.current);
    };
  }, []);

  // Minutes state
  const [twoWayMinutes, setTwoWayMinutes] = useState(0);
  const [internationalMinutes, setInternationalMinutes] = useState(0);
  const [loadingMinutes, setLoadingMinutes] = useState(false);

  // Load agents
  useEffect(() => {
    const loadAgents = async () => {
      setFetching(true);
      try {
        const list = await getAgents();
        setAgents(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error("Failed to load agents:", err);
        toast.error(err?.message || "Failed to load agents");
      } finally {
        setFetching(false);
      }
    };
    loadAgents();
  }, []);

  // Load assistant agents (agents-category) only when needed
  useEffect(() => {
    if (!needAssistant) return;

    const loadAssistantAgents = async () => {
      setAssistantFetching(true);
      try {
        const list = await getAgentsCategory();
        setAssistantAgents(Array.isArray(list) ? list : []);
      } catch (err) {
        console.error("Failed to load assistant agents:", err);
        toast.error(err?.message || "Failed to load assistant agents");
        setAssistantAgents([]);
      } finally {
        setAssistantFetching(false);
      }
    };

    loadAssistantAgents();
  }, [needAssistant]);

  // Fetch minutes
  useEffect(() => {
    const fetchProfileMinutes = async () => {
      setLoadingMinutes(true);
      try {
        const res = await service.get("Profile", {
          headers: { Authorization: `Bearer ${Cookies.get("CallingAgent")}` },
        });

        const minuteObj = res?.data?.data?.twilio_user_minute || {};
        const twoWayMinuteObj = res?.data?.data?.twilio_two_way_user_minute || {};

        let two = 0;
        if (twoWayMinuteObj && typeof twoWayMinuteObj === "object") {
          two = Number(twoWayMinuteObj.minute ?? 0);
        } else {
          two = Number(
            minuteObj?.two_way ??
              minuteObj?.twoWay ??
              minuteObj?.inbound ??
              minuteObj?.inbound_minute ??
              0
          );
        }

        const international = Number(
          minuteObj?.international ?? minuteObj?.international_minute ?? minuteObj?.intl ?? 0
        );

        setTwoWayMinutes(two);
        setInternationalMinutes(international);
      } catch (err) {
        console.warn("Could not fetch profile minutes:", err);
      } finally {
        setLoadingMinutes(false);
      }
    };

    fetchProfileMinutes();
  }, []);

  // Build countries list from google-libphonenumber metadata
  useEffect(() => {
    try {
      // phoneUtil.getSupportedRegions() returns a Set in some builds, convert to array
      const regions = Array.from(phoneUtil.getSupportedRegions ? phoneUtil.getSupportedRegions() : []);
      // Use Intl.DisplayNames for country names
      const dn = new Intl.DisplayNames(["en"], { type: "region" });
      const list = regions
        .map((r) => {
          const cc = phoneUtil.getCountryCodeForRegion(r);
          return {
            code: r,
            name: dn.of(r) || r,
            countryCode: cc,
            // build a label for dropdown
            label: `${dn.of(r) || r} (+${cc})`,
          };
        })
        // sort alphabetically by name
        .sort((a, b) => a.name.localeCompare(b.name));

      setCountries(list);

      // default to IN if available else first entry
      const hasIN = list.find((c) => c.code === "IN");
      setCountryCode(hasIN ? "IN" : (list[0]?.code || ""));
      setQuickCountryCode(hasIN ? "IN" : (list[0]?.code || ""));
    } catch (err) {
      console.error("Error building country list from libphonenumber:", err);
      // fallback to India only if something goes wrong
      setCountries([{ code: "IN", name: "India", countryCode: 91, label: "India (+91)" }]);
      setCountryCode("IN");
      setQuickCountryCode("IN");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Helper: parse and validate a raw number (string). Returns E.164 string or null.
  const parseAndValidateToE164 = (rawNumber, defaultRegion) => {
    if (!rawNumber || typeof rawNumber !== "string") return null;
    const trimmed = rawNumber.trim();
    try {
      // If the number has a leading +, parse without needing region (it will use country code in string)
      const numberObj = phoneUtil.parseAndKeepRawInput(trimmed, defaultRegion || countryCode);
      // Validate (isPossible AND isValid)
      const isPossible = phoneUtil.isPossibleNumber(numberObj);
      const isValid = phoneUtil.isValidNumber(numberObj);
      if (isPossible && isValid) {
        const e164 = phoneUtil.format(numberObj, PNF.E164);
        return e164;
      } else {
        return null;
      }
    } catch (err) {
      // parse errors -> invalid number
      return null;
    }
  };

  // Validate form (manual input)
  const validate = () => {
    const activeAgentId = needAssistant ? selectedAssistantAgentId : selectedAgentId;
    if (!activeAgentId) {
      setError(needAssistant ? "Please select an assistant." : "Please select an agent.");
      return false;
    }
    if (!mobile && uploadedNumbers.length === 0) {
      setError("Enter a valid mobile number or upload an Excel file.");
      return false;
    }
    if (uploadedNumbers.length === 0 && mobile) {
      const e164 = parseAndValidateToE164(mobile, countryCode);
      if (!e164) {
        const selected = countries.find((c) => c.code === countryCode);
        const countryName = selected ? selected.name : countryCode;
        setError(`Enter a valid ${countryName} phone number.`);
        return false;
      }
    }
    setError("");
    return true;
  };

  // Handle Excel upload
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const validExtensions = [".xlsx", ".xls"];
    const fileExtension = file.name.toLowerCase().substring(file.name.lastIndexOf("."));
    if (!validExtensions.includes(fileExtension)) {
      setFileError("Please upload an Excel file (.xlsx or .xls)");
      return;
    }

    setFileError("");
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        if (jsonData.length === 0) {
          setFileError("Excel file is empty");
          return;
        }

        const headers = jsonData[0];
        if (!headers || !headers.map((h) => String(h).toLowerCase()).includes("number")) {
          setFileError("Excel file must have 'Number' column header");
          return;
        }

        const indexOfNumber = headers.map((h) => String(h).toLowerCase()).indexOf("number");

        const normalized = [];
        for (let i = 1; i < jsonData.length; i++) {
          const row = jsonData[i];
          const cell = row && row[indexOfNumber];
          if (!cell) continue;
          const cellStr = String(cell).trim();
          const e164 = parseAndValidateToE164(cellStr, countryCode);
          if (e164) {
            normalized.push(e164);
          } else {
            // skip invalid numbers silently (you could collect warnings)
            continue;
          }
        }

        if (normalized.length === 0) {
          const sel = countries.find((c) => c.code === countryCode);
          setFileError(`No valid ${sel ? sel.name : countryCode} numbers found in the file`);
          return;
        }

        setUploadedNumbers(normalized);
        toast.success(`Successfully loaded ${normalized.length} numbers from Excel file`);
      } catch (error) {
        console.error("Error reading Excel file:", error);
        setFileError("Error reading Excel file. Please check the file format.");
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Download template
  const handleDownloadTemplate = () => {
    const data = [["Number"], ["9876543210"]];
    const ws = XLSX.utils.aoa_to_sheet(data);
    const range = XLSX.utils.decode_range(ws["!ref"]);
    for (let R = range.s.r; R <= range.e.r; ++R) {
      const cellAddress = XLSX.utils.encode_cell({ r: R, c: 0 });
      const cell = ws[cellAddress];
      if (cell) {
        cell.t = "s";
        cell.v = String(cell.v);
      }
    }
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Template");
    XLSX.writeFile(wb, "omni_call_template.xlsx");
  };

  const resolveSelectedKeyword = () => {
    if (needAssistant) {
      const agent = assistantAgents.find(
        (a) => String(a.agent_id ?? a.agentId ?? a.id ?? "") === String(selectedAssistantAgentId)
      );
      return resolvePlivoKeyword(agent);
    }
    const agent = agents.find(
      (a) => String(a.agent_id ?? a.agentId ?? a.id ?? "") === String(selectedAgentId)
    );
    return resolvePlivoKeyword(agent);
  };

  // Submit handler
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validate()) return;

    const numbersToProcess =
      uploadedNumbers.length > 0 ? uploadedNumbers : [mobile];

    if (uploadedNumbers.length === 0 && !mobile.trim()) {
      setError("Please enter a mobile number or upload an Excel file.");
      return;
    }

    setError("");
    try {
      setSubmitting(true);
      let successCount = 0;
      let errorCount = 0;
      let logFailedCount = 0;
      const keyword = resolveSelectedKeyword();

      for (let i = 0; i < numbersToProcess.length; i++) {
        const raw = numbersToProcess[i];
        try {
          let toNumber = raw;
          if (!toNumber.startsWith("+")) {
            const e164 = parseAndValidateToE164(raw, countryCode);
            if (!e164) {
              throw new Error("Invalid number after parsing");
            }
            toNumber = e164;
          }

          const { logError } = await startPlivoCallAndLog({
            keyword,
            phone_number: toNumber,
          });
          successCount++;
          if (logError) logFailedCount++;
        } catch (err) {
          console.error("Plivo call error for number", raw, ":", err);
          errorCount++;
        }

        if (i < numbersToProcess.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, BULK_CALL_DELAY_MS));
        }
      }

      if (successCount > 0) {
        const logNote =
          logFailedCount > 0 ? ` (${logFailedCount} call log(s) failed to save)` : "";
        toast.success(`Successfully dispatched ${successCount} calls!${logNote}`);
      }
      if (errorCount > 0) toast.error(`${errorCount} calls failed. Please check the logs.`);

      // Clear form
      setMobile("");
      setUploadedNumbers([]);
      setSelectedAgentId("");
      setSelectedAssistantAgentId("");
      setNeedAssistant(false);
      setError("");
      setFileError("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("omni/call error:", err);
      toast.error(err?.message || "Failed to trigger calls");
    } finally {
      setSubmitting(false);
    }
  };

  const openQuickAssist = async () => {
    setShowQuickAssist(true);
    setQuickMobile("");
    setError("");
  };

  const closeQuickAssist = () => {
    if (quickSubmitting) return;
    if (quickHangupDetected && quickAgentCountdown > 0) return; // keep window open during creation period
    setShowQuickAssist(false);
    setQuickMobile("");
    setQuickStatusText("");
    setQuickHangupDetected(false);
    setQuickAgentCountdown(0);
    stopQuickAssistPolling();
    if (quickAssistCountdownRef.current) {
      clearInterval(quickAssistCountdownRef.current);
      quickAssistCountdownRef.current = null;
    }
  };

  const stopQuickAssistPolling = () => {
    if (quickAssistTimeoutRef.current) {
      clearTimeout(quickAssistTimeoutRef.current);
      quickAssistTimeoutRef.current = null;
    }
    if (quickAssistIntervalRef.current) {
      clearInterval(quickAssistIntervalRef.current);
      quickAssistIntervalRef.current = null;
    }
  };

  const startAgentCreationCountdown = (seconds = 300) => {
    if (quickAssistCountdownRef.current) {
      clearInterval(quickAssistCountdownRef.current);
      quickAssistCountdownRef.current = null;
    }
    setQuickAgentCountdown(seconds);
    quickAssistCountdownRef.current = setInterval(() => {
      setQuickAgentCountdown((prev) => {
        if (prev <= 1) {
          if (quickAssistCountdownRef.current) {
            clearInterval(quickAssistCountdownRef.current);
            quickAssistCountdownRef.current = null;
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const pollLatestOmnidimLogUntilCompleted = async () => {
    try {
      const res = await service.get(OMNI_LOGS_ENDPOINT, {
        params: { pageno: 1, pagesize: 1 },
      });
      const data = res?.data;

      const item = Array.isArray(data?.call_log_data) ? data.call_log_data[0] : null;
      if (!item) return;

      const status = String(item.status ?? "").trim().toLowerCase();
      const id = item.id;

      if (status === "completed") {
        stopQuickAssistPolling();
        if (id) {
          setQuickHangupDetected(true);
          setQuickStatusText(
            "After call hangup don't close the window. It will take 5 min to create the agent."
          );
          startAgentCreationCountdown(300);
          const completeRes = await runOmniFlowComplete({ call_id: String(id) });
          if (
            completeRes?.success === true &&
            String(completeRes?.status || "").toLowerCase() === "completed" &&
            String(completeRes?.action || "").toLowerCase() === "agent_created"
          ) {
            // stop countdown early; agent is created
            if (quickAssistCountdownRef.current) {
              clearInterval(quickAssistCountdownRef.current);
              quickAssistCountdownRef.current = null;
            }
            setQuickAgentCountdown(0);
            setQuickStatusText("Agent created successfully. You can close this window now.");
          }
        }
      }
    } catch (err) {
      // keep polling; do not break on transient errors
      console.warn("Polling logs failed:", err);
    }
  };

  const startQuickAssistPolling = () => {
    stopQuickAssistPolling();

    // wait 20 seconds first
    quickAssistTimeoutRef.current = setTimeout(async () => {
      await pollLatestOmnidimLogUntilCompleted();

      // then poll every 30 seconds until completed
      quickAssistIntervalRef.current = setInterval(() => {
        pollLatestOmnidimLogUntilCompleted();
      }, 30 * 1000);
    }, 2 * 60 * 1000);
  };

  const submitQuickAssist = async () => {
    if (!quickMobile.trim()) return toast.error("Please enter a mobile number.");

    const e164 = parseAndValidateToE164(quickMobile, quickCountryCode || countryCode);
    if (!e164) {
      const selected = countries.find((c) => c.code === (quickCountryCode || countryCode));
      const countryName = selected ? selected.name : (quickCountryCode || countryCode);
      return toast.error(`Enter a valid ${countryName} phone number.`);
    }

    setQuickSubmitting(true);
    try {
      const to_number = String(e164); // keep E.164 with +
      const payload = {
        to_number,
        agent_id: QUICK_ASSIST_AGENT_ID,
        from_number_id: QUICK_ASSIST_FROM_NUMBER_ID,
      };
      await runOmniFlow(payload);
      startQuickAssistPolling();
      setQuickStatusText("Call dispatched. Please wait for call hangup...");
      toast.success("Call dispatched successfully!");
    } catch (err) {
      console.error("quick run-omni-flow error:", err);
      toast.error(err?.message || "Failed to trigger call");
    } finally {
      setQuickSubmitting(false);
    }
  };

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-sd bg-white rounded-xl shadow p-6">
        <div className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-800">Send two way call</h2>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="text-sm font-medium text-gray-700 mr-2">Remaining Minutes</div>
              <div className="flex items-center gap-2 bg-blue-50 p-2 rounded-lg border border-blue-200">
                <div className="flex flex-col items-center px-3">
                  <span className="text-xs text-gray-600">Two-way</span>
                  <span className="text-base font-semibold text-gray-800">{loadingMinutes ? "..." : twoWayMinutes}</span>
                </div>

                <div className="h-6 w-[1px] bg-gray-300" />

                <div className="flex flex-col items-center px-3">
                  <span className="text-xs text-gray-600">International</span>
                  <span className="text-base font-semibold text-gray-800">{loadingMinutes ? "..." : internationalMinutes}</span>
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              <label className="px-4 py-2 bg-gray-600 text-white rounded-xl hover:bg-gray-700 cursor-pointer">
                Upload Excel
                <input type="file" accept=".xlsx,.xls" onChange={handleFileUpload} ref={fileInputRef} className="hidden" />
              </label>
              <button onClick={handleDownloadTemplate} className="bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-xl transition">
                Download Excel
              </button>
            </div>
          </div>
        </div>

        {fileError && (
          <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded">
            {fileError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <label className="block text-sm font-medium text-gray-700">Agent</label>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setNeedAssistant((prev) => {
                    const next = !prev;
                    // clear selection when switching modes
                    setError("");
                    if (next) {
                      setSelectedAgentId("");
                    } else {
                      setSelectedAssistantAgentId("");
                    }
                    return next;
                  });
                }}
                className={`px-3 py-1.5 rounded-lg text-sm border ${
                  needAssistant
                    ? "bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700"
                    : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                }`}
              >
               Need Assistance  
              </button>

              <button
                type="button"
                onClick={openQuickAssist}
                className="px-3 py-1.5 rounded-lg text-sm border border-emerald-600 text-emerald-700 bg-white hover:bg-emerald-50"
              >
                Need AI Call Assistance
              </button>
            </div>
          </div>

          <div>
            {needAssistant ? (
              <select
                value={selectedAssistantAgentId}
                onChange={(e) => setSelectedAssistantAgentId(e.target.value)}
                className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                  error && !selectedAssistantAgentId
                    ? "border-red-400 focus:ring-red-300"
                    : "focus:ring-emerald-200"
                }`}
                disabled={assistantFetching}
                required
              >
                <option value="">
                  {assistantFetching ? "Loading assistants..." : "-- Select an assistant --"}
                </option>
                {assistantAgents.map((a) => {
                  const value = a.agent_id ?? a.id ?? "";
                  const labelLeft = a.agent_id ?? a.id ?? "";
                  const labelRight = a.name || a.category_name || a.category || `Assistant ${labelLeft}`;
                  return (
                    <option key={a.id ?? value} value={value}>
                      {labelLeft ? `${labelLeft} — ${labelRight}` : labelRight}
                    </option>
                  );
                })}
              </select>
            ) : (
              <select
                value={selectedAgentId}
                onChange={(e) => setSelectedAgentId(e.target.value)}
                className={`w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                  error && !selectedAgentId
                    ? "border-red-400 focus:ring-red-300"
                    : "focus:ring-indigo-200"
                }`}
                disabled={fetching}
                required
              >
                <option value="">{fetching ? "Loading agents..." : "-- Select an agent --"}</option>
                {agents.map((a) => (
                  <option key={a.id} value={a.agent_id}>
                    {a.agent_id} — {a.name || `Agent ${a.agent_id}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          {uploadedNumbers.length === 0 && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>

              <div className="flex gap-2">
                <div className="w-52">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="tel"
                  placeholder="Enter phone number (national or +...)"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className={`flex-1 border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                    error ? "border-red-400 focus:ring-red-300" : "focus:ring-indigo-200"
                  }`}
                />
              </div>
              
              
              {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
            </div>
          )}

          {uploadedNumbers.length > 0 && (
            <div className="p-3 bg-green-50 border border-green-200 rounded">
              <div className="text-sm text-gray-700">
                Loaded <span className="font-semibold">{uploadedNumbers.length}</span> numbers (normalized to E.164).
              </div>
              <div className="mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setUploadedNumbers([]);
                    setFileError("");
                    if (fileInputRef.current) fileInputRef.current.value = "";
                  }}
                  className="px-3 py-1 bg-gray-200 rounded hover:bg-gray-300 text-sm"
                >
                  Remove uploaded numbers
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => {
                setMobile("");
                setSelectedAgentId("");
                setSelectedAssistantAgentId("");
                setNeedAssistant(false);
                setShowQuickAssist(false);
                setError("");
                setUploadedNumbers([]);
                setFileError("");
                if (fileInputRef.current) fileInputRef.current.value = "";
                // reset to India if present
                if (countries.find((c) => c.code === "IN")) setCountryCode("IN");
              }}
              className="px-4 py-2 text-sm bg-gray-200 rounded hover:bg-gray-300"
              disabled={submitting}
            >
              Clear
            </button>

            <button type="submit" disabled={submitting} className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700">
              {submitting ? "Sending..." : "Send Call"}
            </button>
          </div>
        </form>

        {showQuickAssist && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
              <div className="flex items-center justify-between px-5 py-4 border-b">
                <div className="text-lg font-semibold text-gray-800">Need Assistant & create agent</div>
                <button
                  type="button"
                  onClick={closeQuickAssist}
                  className="text-gray-500 hover:text-gray-700"
                  disabled={quickSubmitting || (quickHangupDetected && quickAgentCountdown > 0)}
                >
                  ✕
                </button>
              </div>

              <div className="px-5 py-4 space-y-4">
                {quickStatusText && (
                  <div
                    className={`text-sm rounded-lg px-3 py-2 border ${
                      quickHangupDetected
                        ? "bg-amber-50 border-amber-200 text-amber-800"
                        : "bg-blue-50 border-blue-200 text-blue-800"
                    }`}
                  >
                    <div className="font-semibold">{quickStatusText}</div>
                    {quickHangupDetected && quickAgentCountdown > 0 && (
                      <div className="mt-1 text-xs">
                        Please keep this window open for{" "}
                        <span className="font-semibold">
                          {Math.floor(quickAgentCountdown / 60)}:
                          {String(quickAgentCountdown % 60).padStart(2, "0")}
                        </span>
                        .
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mobile Number</label>
                  <div className="flex gap-2">
                    <div className="w-52">
                      <select
                        value={quickCountryCode}
                        onChange={(e) => setQuickCountryCode(e.target.value)}
                        className="w-full border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200"
                        disabled={quickSubmitting}
                      >
                        {countries.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <input
                      type="tel"
                      placeholder="Enter phone number (national or +...)"
                      value={quickMobile}
                      onChange={(e) => setQuickMobile(e.target.value)}
                      className="flex-1 border rounded px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200"
                      disabled={quickSubmitting}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 px-5 py-4 border-t">
                <button
                  type="button"
                  onClick={closeQuickAssist}
                  className="px-4 py-2 text-sm bg-gray-200 rounded hover:bg-gray-300"
                  disabled={quickSubmitting || (quickHangupDetected && quickAgentCountdown > 0)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={submitQuickAssist}
                  className="px-4 py-2 text-sm bg-emerald-600 text-white rounded hover:bg-emerald-700 disabled:opacity-60"
                  disabled={quickSubmitting}
                >
                  {quickSubmitting ? "Sending..." : "Send Call"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}