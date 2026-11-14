import React from "react";

const RICHA_APK_URL = "https://ibcrm.in/assets/assetss/files/richa.apk";

export default function DownloadApkPage() {
  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6">
      <div className="rounded-3xl border border-indigo-100 bg-white p-8 shadow-sm sm:p-10">
        <p className="inline-flex items-center rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
          Android App
        </p>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
          Download Richa AI Store Icon
        </h1>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-slate-600">
          Install the Richa Android app to manage calls, leads, and follow-ups on the go.
          Tap the button below to download the APK file to your device.
        </p>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <a
            href={RICHA_APK_URL}
            download="richa.apk"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            Download Richa AI Store Icon
          </a>
          <p className="text-xs text-slate-500">File: richa.apk · Android devices</p>
        </div>

        <div className="mt-8 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
          <p className="font-semibold text-slate-800">Quick tip</p>
          <p className="mt-1">
            After download, open the APK and allow install from unknown sources if Android asks
            for permission.
          </p>
        </div>
      </div>
    </div>
  );
}
