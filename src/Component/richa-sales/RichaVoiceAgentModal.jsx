import React, { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Send, Volume2, X } from "lucide-react";
import {
  isIOSDevice,
  speakText,
  stopRichaSpeech,
  unlockRichaSpeech,
} from "../../hooks/useRichaVoiceAgent";

/** Pause after user stops talking before calling the API (1–2s). */
const SILENCE_MS = 1700;
const SPEECH_RMS_THRESHOLD = 0.015;

function maskMobile(mobile) {
  const digits = String(mobile || "").replace(/\D/g, "");
  if (digits.length < 4) return "Talking in browser";
  const last4 = digits.slice(-4);
  return `+91 ••••••${last4}`;
}

function waitForSpeechIdle(timeoutMs = 45000) {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      resolve();
      return;
    }
    const started = Date.now();
    const tick = () => {
      const synth = window.speechSynthesis;
      if (!synth.speaking && !synth.pending) {
        resolve();
        return;
      }
      if (Date.now() - started >= timeoutMs) {
        resolve();
        return;
      }
      window.setTimeout(tick, 100);
    };
    // Give TTS a moment to enter speaking state.
    window.setTimeout(tick, 80);
  });
}

function pickRecorderMime() {
  if (typeof MediaRecorder === "undefined") return { mimeType: "", ext: "webm" };
  const candidates = [
    { mimeType: "audio/mp4", ext: "mp4" },
    { mimeType: "audio/aac", ext: "aac" },
    { mimeType: "audio/webm;codecs=opus", ext: "webm" },
    { mimeType: "audio/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: "", ext: "webm" };
}

export default function RichaVoiceAgentModal({
  open,
  mobile,
  agentName,
  messages,
  status,
  error,
  pendingHearText,
  onHearPending,
  onClose,
  onSendText,
  onSendAudio,
}) {
  const [input, setInput] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const [hint, setHint] = useState("Ready");
  const chatEndRef = useRef(null);
  const voiceActiveRef = useRef(false);
  const streamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const speakingRef = useRef(false);
  const silenceStartedAtRef = useRef(0);
  const rafRef = useRef(0);
  const busyRef = useRef(false);
  /** True while API / Richa TTS — do not listen or cut segments. */
  const botTurnRef = useRef(false);
  const statusRef = useRef(status);
  const monitorRef = useRef(() => {});
  const startSegmentRef = useRef(() => {});
  const resumeListeningRef = useRef(() => {});

  statusRef.current = status;

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, status]);

  // Mute mic while Richa thinks/speaks so her voice is not captured as the user.
  useEffect(() => {
    const stream = streamRef.current;
    if (!stream) return;
    const mute = status === "speaking" || status === "thinking" || botTurnRef.current;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !mute;
    });
  }, [status]);

  const stopMonitor = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
  }, []);

  const stopVoice = useCallback(() => {
    voiceActiveRef.current = false;
    botTurnRef.current = false;
    setVoiceActive(false);
    stopMonitor();
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
    } catch {
      /* ignore */
    }
    mediaRecorderRef.current = null;
    streamRef.current?.getTracks?.().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close?.().catch(() => {});
    audioCtxRef.current = null;
    analyserRef.current = null;
    chunksRef.current = [];
    speakingRef.current = false;
    silenceStartedAtRef.current = 0;
    setHint("Ready — you can type instead");
  }, [stopMonitor]);

  useEffect(() => {
    if (!open) {
      stopVoice();
      setInput("");
      setHint("Ready");
    }
  }, [open, stopVoice]);

  useEffect(
    () => () => {
      stopVoice();
      stopRichaSpeech();
    },
    [stopVoice]
  );

  const setMicEnabled = useCallback((enabled) => {
    streamRef.current?.getAudioTracks?.().forEach((track) => {
      track.enabled = enabled;
    });
  }, []);

  const resumeListening = useCallback(() => {
    if (!voiceActiveRef.current || !streamRef.current) return;
    botTurnRef.current = false;
    busyRef.current = false;
    speakingRef.current = false;
    silenceStartedAtRef.current = 0;
    setMicEnabled(true);
    setHint("Listening… pause ~2s to send");
    startSegmentRef.current();
    stopMonitor();
    rafRef.current = requestAnimationFrame(() => monitorRef.current());
  }, [setMicEnabled, stopMonitor]);

  resumeListeningRef.current = resumeListening;

  const startSegment = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || !voiceActiveRef.current) return;

    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
    } catch {
      /* ignore */
    }

    const { mimeType, ext } = pickRecorderMime();
    let recorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
    } catch {
      setHint("Recording not supported — please type instead");
      return;
    }

    const usedType = recorder.mimeType || mimeType || "audio/webm";
    chunksRef.current = [];
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (event) => {
      if (event.data?.size) chunksRef.current.push(event.data);
    };

    recorder.onstop = async () => {
      const blob = new Blob(chunksRef.current, { type: usedType });
      chunksRef.current = [];

      // Ignore empty / tiny cuts (noise only).
      if (!voiceActiveRef.current) return;
      if (blob.size < 900) {
        if (voiceActiveRef.current && !botTurnRef.current) {
          resumeListeningRef.current();
        }
        return;
      }

      botTurnRef.current = true;
      busyRef.current = true;
      stopMonitor();
      setMicEnabled(false);
      setHint("Richa is thinking…");

      try {
        const file = new File([blob], `speech.${ext}`, { type: usedType });
        // Prefer File so API gets a sensible name/type on iOS (mp4).
        await onSendAudio?.(file);
      } catch {
        setHint("Could not send audio — try typing");
        if (voiceActiveRef.current) {
          resumeListeningRef.current();
        }
        return;
      }

      // Wait until Richa finishes speaking, then listen again.
      setHint("Richa is speaking…");
      await waitForSpeechIdle();
      // Extra beat so last syllable / status settle.
      await new Promise((r) => window.setTimeout(r, 280));

      if (!voiceActiveRef.current) return;
      resumeListeningRef.current();
    };

    try {
      // timeslice keeps chunks flowing so pause-stop blob is not empty
      recorder.start(250);
    } catch {
      setHint("Could not start mic — try typing");
    }
  }, [onSendAudio, setMicEnabled, stopMonitor]);

  startSegmentRef.current = startSegment;

  const monitor = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser || !voiceActiveRef.current) return;

    // Do not cut audio while API / TTS is in progress.
    if (botTurnRef.current || busyRef.current) {
      rafRef.current = requestAnimationFrame(() => monitorRef.current());
      return;
    }

    const data = new Uint8Array(analyser.fftSize);
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) {
      const v = (data[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / data.length);
    const now = Date.now();

    if (rms >= SPEECH_RMS_THRESHOLD) {
      speakingRef.current = true;
      silenceStartedAtRef.current = 0;
      setHint("Hearing you…");
    } else if (speakingRef.current) {
      if (!silenceStartedAtRef.current) silenceStartedAtRef.current = now;
      const pausedFor = now - silenceStartedAtRef.current;
      if (pausedFor >= SILENCE_MS) {
        speakingRef.current = false;
        silenceStartedAtRef.current = 0;
        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state === "recording") {
          setHint("Sending…");
          try {
            recorder.stop();
          } catch {
            resumeListeningRef.current();
          }
          return;
        }
      } else if (pausedFor > 400) {
        setHint("Pause detected…");
      }
    }

    rafRef.current = requestAnimationFrame(() => monitorRef.current());
  }, []);

  monitorRef.current = monitor;

  const startVoice = async () => {
    if (!navigator?.mediaDevices?.getUserMedia) {
      setHint("Mic not supported — please type instead");
      return;
    }
    try {
      // Welcome TTS must start in this tap (before await) for iOS.
      const welcome =
        messages.find((m) => m.role === "assistant")?.text ||
        "Hi, I'm Richa AI. How can I help you with Richa Sales?";
      botTurnRef.current = true;
      speakText(welcome);
      setHint("Richa is speaking…");

      const streamPromise = navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const stream = await streamPromise;
      streamRef.current = stream;
      setMicEnabled(false);

      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      const audioCtx = new AudioCtx();
      if (audioCtx.state === "suspended") {
        await audioCtx.resume();
      }
      audioCtxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;
      voiceActiveRef.current = true;
      setVoiceActive(true);

      // Wait for welcome to finish, then start the listen → pause → API → speak loop.
      await waitForSpeechIdle();
      await new Promise((r) => window.setTimeout(r, 250));
      if (!voiceActiveRef.current) return;
      resumeListeningRef.current();
    } catch {
      setHint("Mic denied — please type instead");
      stopVoice();
    }
  };

  const handleHearReply = async () => {
    botTurnRef.current = true;
    busyRef.current = true;
    stopMonitor();
    setMicEnabled(false);
    setHint("Playing Richa’s reply…");
    onHearPending?.();
    await waitForSpeechIdle();
    await new Promise((r) => window.setTimeout(r, 250));
    if (voiceActiveRef.current) {
      resumeListeningRef.current();
    } else {
      botTurnRef.current = false;
      busyRef.current = false;
      setHint("Ready");
    }
  };

  const handleSend = async (event) => {
    event?.preventDefault?.();
    const text = input.trim();
    if (!text || busyRef.current || status === "thinking" || status === "bootstrapping") return;
    if (isIOSDevice()) unlockRichaSpeech();

    botTurnRef.current = true;
    busyRef.current = true;
    stopMonitor();
    setMicEnabled(false);
    setHint("Richa is thinking…");
    try {
      await onSendText?.(text);
      setInput("");
      setHint("Richa is speaking…");
      await waitForSpeechIdle();
      await new Promise((r) => window.setTimeout(r, 250));
      if (voiceActiveRef.current) {
        resumeListeningRef.current();
      } else {
        botTurnRef.current = false;
        busyRef.current = false;
        setHint("Ready");
      }
    } catch {
      setHint("Could not send — try again");
      if (voiceActiveRef.current) resumeListeningRef.current();
      else {
        botTurnRef.current = false;
        busyRef.current = false;
      }
    }
  };

  if (!open) return null;

  const busy = status === "bootstrapping" || status === "thinking";

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/55 p-0 sm:items-center sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl">
        <div className="border-b border-indigo-100 bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-indigo-100">
                In-browser voice
              </p>
              <h3 className="mt-1 text-lg font-bold">Talking with {agentName || "Richa AI"}</h3>
              <p className="mt-1 text-sm text-indigo-100">{maskMobile(mobile)}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-white/15 p-2 hover:bg-white/25"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 px-4 py-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200 bg-white text-slate-800"
                }`}
              >
                {msg.text}
              </div>
            </div>
          ))}
          {status === "thinking" ? (
            <p className="text-sm text-slate-500">Richa is thinking…</p>
          ) : null}
          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          {pendingHearText && isIOSDevice() && status !== "speaking" ? (
            <button
              type="button"
              onClick={handleHearReply}
              className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700"
            >
              <Volume2 className="h-4 w-4" />
              Tap to hear Richa
            </button>
          ) : null}
          <div ref={chatEndRef} />
        </div>

        <div className="border-t border-slate-200 bg-white p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            {!voiceActive ? (
              <button
                type="button"
                onClick={startVoice}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                <Mic className="h-4 w-4" />
                Speak to Richa (Demo)
              </button>
            ) : (
              <button
                type="button"
                onClick={stopVoice}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white hover:bg-rose-700"
              >
                <MicOff className="h-4 w-4" />
                Stop voice chat
              </button>
            )}
            {pendingHearText ? (
              <button
                type="button"
                onClick={handleHearReply}
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-100"
              >
                <Volume2 className="h-4 w-4" />
                Hear reply
              </button>
            ) : null}
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              <PhoneOff className="h-4 w-4" />
              End call
            </button>
          </div>

          <form onSubmit={handleSend} className="flex items-end gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type a message…"
              disabled={busy}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
          <p className="mt-2 text-xs text-slate-500">{hint}</p>
        </div>
      </div>
    </div>
  );
}
