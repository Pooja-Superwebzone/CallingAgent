import React, { useCallback, useEffect, useState } from "react";
import Cookies from "js-cookie";
import QRCode from "qrcode";
import { toast } from "react-hot-toast";
import { canAccessRedjinniQr } from "../../utils/authRoles";

const TALK_LAB_URL = "https://api-main.ibcrm.in/redjinni-talk-lab";

const loginToken = () =>
  Cookies.get("CallingAgent") ||
  localStorage.getItem("ibcrmtoken") ||
  Cookies.get("token") ||
  "";

export default function AdminRedjinniQrPage() {
  const email = String(Cookies.get("email") || "").trim().toLowerCase();
  const allowed = canAccessRedjinniQr(email);
  const [qrSrc, setQrSrc] = useState("");
  const [talkUrl, setTalkUrl] = useState("");
  const [generating, setGenerating] = useState(false);

  const generate = useCallback(async () => {
    const token = loginToken();
    if (!token) {
      setQrSrc("");
      setTalkUrl("");
      toast.error("Login token was not found. Sign in again.");
      return;
    }

    const url = `${TALK_LAB_URL}?token=${encodeURIComponent(token)}`;
    setGenerating(true);
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: "M",
      });
      setTalkUrl(url);
      setQrSrc(dataUrl);
    } catch (error) {
      setQrSrc("");
      setTalkUrl("");
      toast.error(error?.message || "Could not generate the QR code.");
    } finally {
      setGenerating(false);
    }
  }, []);

  useEffect(() => {
    if (allowed) generate();
  }, [generate, allowed]);

  if (!allowed) {
    return (
      <div className="p-6">
        <p className="text-sm text-slate-600">This section is not available for this account.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">Admin</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">Redjinni QR code</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
          Generate a QR code for the Redjinni talk lab. It uses the token from your login profile.
          Scanning or clicking the code opens the page directly.
        </p>

        <button
          type="button"
          onClick={generate}
          disabled={generating}
          className="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {generating ? "Generating…" : "Generate QR code"}
        </button>

        {qrSrc && talkUrl ? (
          <div className="mt-8 flex flex-col items-start gap-4">
            <a
              href={talkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
              title="Open Redjinni talk lab"
            >
              <img src={qrSrc} alt="Redjinni talk lab QR code" className="h-64 w-64" />
            </a>
            <p className="text-sm text-slate-600">
              Click the QR code to open{" "}
              <a href={talkUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-indigo-700 underline">
                Redjinni talk lab
              </a>{" "}
              with your login token.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
