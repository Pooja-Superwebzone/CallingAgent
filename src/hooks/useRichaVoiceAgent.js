import { useCallback, useRef, useState } from "react";
import { bootstrapGuest, resetSession, sendTurn } from "../api/voiceTalkLabGuest";

/** Keep utterance alive — Chrome/iOS can drop speech if utterance is GC'd. */
let activeUtterance = null;
let speechUnlocked = false;
let iosWatchdogId = 0;

export function isIOSDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const iOSUa = /iPad|iPhone|iPod/i.test(ua);
  const iPadOs = navigator.platform === "MacIntel" && Number(navigator.maxTouchPoints || 0) > 1;
  return iOSUa || iPadOs;
}

function ensureVoicesLoaded() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  return window.speechSynthesis.getVoices() || [];
}

if (typeof window !== "undefined" && window.speechSynthesis) {
  ensureVoicesLoaded();
  window.speechSynthesis.onvoiceschanged = () => {
    ensureVoicesLoaded();
  };
}

/** Prefer warmer, clearer female English voices over flat system defaults. */
function scoreVoice(voice) {
  const name = String(voice?.name || "");
  const lang = String(voice?.lang || "");
  if (!/^en/i.test(lang) && !/english/i.test(name)) return -1000;

  let score = 0;
  // Premium / neural / enhanced voices sound much less dull.
  if (/premium|enhanced|neural|natural|online|wavenet|neural2/i.test(name)) score += 40;
  // Preferred warmer female voices (iOS / macOS / Windows / Chrome).
  if (
    /siri|nora|flo|zoe|ava|allison|kathy|karen|moira|tessa|serena|fiona|veena|raveena|neerja|priya|aria|jenny|sara|zira|google uk english female|google us english|microsoft aria|microsoft jenny/i.test(
      name
    )
  ) {
    score += 35;
  }
  // Acceptable classic female (better than male defaults, still a bit flat).
  if (/samantha|susan|victoria|karen|moira/i.test(name)) score += 18;
  // Indian English when available — good for Richa branding.
  if (/^en-IN/i.test(lang) || /india|veena|raveena|neerja/i.test(name)) score += 22;
  if (/^en-GB/i.test(lang)) score += 8;
  if (/^en-US/i.test(lang) || /^en-AU/i.test(lang)) score += 10;
  // Soft preference for local voices (more reliable on mobile).
  if (voice.localService) score += 6;
  // Avoid novelty / robotic / male defaults that sound dull or odd.
  if (
    /fred|alex|daniel|david|mark|tom|ralph|bruce|albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|junior|pipe organ|trinoids|whisper|zarvox|robot/i.test(
      name
    )
  ) {
    score -= 50;
  }
  if (/male/i.test(name) && !/female/i.test(name)) score -= 25;
  return score;
}

function pickEnglishVoice() {
  const voices = ensureVoicesLoaded();
  if (!voices.length) return null;
  const ranked = [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a));
  const best = ranked[0];
  if (best && scoreVoice(best) > -500) return best;
  return (
    voices.find((v) => /samantha|karen|moira|tessa|zoe|ava/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    voices[0] ||
    null
  );
}

function buildUtterance(text) {
  const utterance = new SpeechSynthesisUtterance(String(text));
  const voice = pickEnglishVoice();
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang || "en-US";
  } else {
    utterance.lang = isIOSDevice() ? "en-US" : "en-IN";
  }
  // Slightly brighter / livelier than default flat TTS.
  utterance.rate = isIOSDevice() ? 1.08 : 1.1;
  utterance.pitch = isIOSDevice() ? 1.15 : 1.12;
  utterance.volume = 1;
  return utterance;
}

function kickIosSpeech(synth) {
  // Classic iOS Safari bug: utterance sits in queue until pause/resume.
  try {
    synth.pause();
    synth.resume();
  } catch {
    /* ignore */
  }
}

function stopIosWatchdog() {
  if (iosWatchdogId) {
    window.clearInterval(iosWatchdogId);
    iosWatchdogId = 0;
  }
}

function startIosWatchdog() {
  if (!isIOSDevice() || typeof window === "undefined") return;
  stopIosWatchdog();
  iosWatchdogId = window.setInterval(() => {
    const synth = window.speechSynthesis;
    if (!synth) {
      stopIosWatchdog();
      return;
    }
    if (synth.speaking) {
      kickIosSpeech(synth);
    } else if (!synth.pending) {
      stopIosWatchdog();
    }
  }, 4000);
}

/** Split long replies — iOS often drops long single utterances. */
function chunkSpeechText(text, maxLen = 180) {
  const raw = String(text || "").trim();
  if (!raw) return [];
  if (raw.length <= maxLen) return [raw];
  const parts = [];
  let rest = raw;
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf(" ", maxLen);
    if (cut < maxLen * 0.4) cut = maxLen;
    parts.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  if (rest) parts.push(rest);
  return parts.filter(Boolean);
}

export function speakText(text, { onEnd } = {}) {
  if (!text || typeof window === "undefined" || !window.speechSynthesis) {
    onEnd?.();
    return;
  }
  const synth = window.speechSynthesis;
  const ios = isIOSDevice();
  const finished = { done: false };
  const complete = () => {
    if (finished.done) return;
    finished.done = true;
    stopIosWatchdog();
    activeUtterance = null;
    onEnd?.();
  };

  try {
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }

    const chunks = ios ? chunkSpeechText(text) : [String(text)];
    let index = 0;

    const speakNext = () => {
      if (index >= chunks.length) {
        complete();
        return;
      }
      const utterance = buildUtterance(chunks[index]);
      index += 1;
      activeUtterance = utterance;
      utterance.onend = () => {
        if (ios) kickIosSpeech(synth);
        speakNext();
      };
      utterance.onerror = () => {
        // Skip failed chunk; keep going so a later chunk may still play.
        speakNext();
      };

      if (ios) {
        synth.speak(utterance);
        kickIosSpeech(synth);
        window.setTimeout(() => kickIosSpeech(synth), 40);
        startIosWatchdog();
      } else {
        window.setTimeout(() => {
          try {
            if (synth.paused) synth.resume();
            synth.speak(utterance);
          } catch {
            complete();
          }
        }, 60);
      }
    };

    speakNext();
  } catch {
    complete();
  }
}

/**
 * Must run synchronously inside a tap/click on iOS.
 * Silent/volume-0 unlock does NOT work on iPhone — speak a real short word.
 */
export function unlockRichaSpeech() {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  const synth = window.speechSynthesis;
  const ios = isIOSDevice();
  try {
    ensureVoicesLoaded();
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }
    const unlock = buildUtterance(ios ? "Hi" : " ");
    unlock.volume = ios ? 0.35 : 0.01;
    unlock.rate = ios ? 1.05 : 2;
    activeUtterance = unlock;
    synth.speak(unlock);
    if (ios) kickIosSpeech(synth);
    speechUnlocked = true;
  } catch {
    /* ignore */
  }
}

export function stopRichaSpeech() {
  stopIosWatchdog();
  if (typeof window !== "undefined" && window.speechSynthesis) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
  activeUtterance = null;
}

export function hasUnlockedRichaSpeech() {
  return speechUnlocked;
}

const WELCOME = "Hi, I'm Richa AI. How can I help you with Richa Sales?";

export default function useRichaVoiceAgent() {
  const busyRef = useRef(false);
  const [sessionId, setSessionId] = useState(null);
  const [agentKeyword, setAgentKeyword] = useState("richa");
  const [agentName, setAgentName] = useState("Richa AI");
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  /** Last assistant line that may need a user tap on iOS to play. */
  const [pendingHearText, setPendingHearText] = useState("");

  const appendMessages = useCallback((userMessage, assistantReply) => {
    setMessages((prev) => {
      const next = [...prev];
      if (userMessage) {
        next.push({
          id: `u-${Date.now()}-${Math.random()}`,
          role: "user",
          text: String(userMessage),
        });
      }
      if (assistantReply) {
        next.push({
          id: `a-${Date.now()}-${Math.random()}`,
          role: "assistant",
          text: String(assistantReply),
        });
      }
      return next;
    });
    if (assistantReply) {
      const reply = String(assistantReply);
      setPendingHearText(reply);
      setStatus("speaking");
      speakText(reply, {
        onEnd: () => setStatus((s) => (s === "speaking" ? "idle" : s)),
      });
    }
  }, []);

  const hearPending = useCallback(() => {
    const text = pendingHearText;
    if (!text) return;
    unlockRichaSpeech();
    setStatus("speaking");
    speakText(text, {
      onEnd: () => setStatus((s) => (s === "speaking" ? "idle" : s)),
    });
  }, [pendingHearText]);

  const start = useCallback(async () => {
    setError("");
    setStatus("bootstrapping");
    setPendingHearText("");
    busyRef.current = true;
    try {
      const data = await bootstrapGuest();
      const keyword = data?.default_agent || data?.agent?.keyword || "richa";
      const name = data?.agent?.name || "Richa AI";
      const sid = data?.session_id;
      if (!sid) throw new Error("Session id missing from server.");

      setSessionId(sid);
      setAgentKeyword(keyword);
      setAgentName(name);
      setMessages([
        {
          id: `welcome-${Date.now()}`,
          role: "assistant",
          text: WELCOME,
        },
      ]);
      setPendingHearText(WELCOME);
      setStatus("idle");
      // Welcome TTS is triggered from the Speak button (user gesture) so browsers allow audio.
      return { sessionId: sid, agentKeyword: keyword, agentName: name };
    } catch (err) {
      setStatus("error");
      setError(err?.message || "Failed to start voice agent.");
      throw err;
    } finally {
      busyRef.current = false;
    }
  }, []);

  const sendText = useCallback(
    async (text) => {
      const message = String(text || "").trim();
      if (!message) return;
      if (busyRef.current || status === "thinking" || status === "bootstrapping") return;
      if (!sessionId) throw new Error("Session not started.");

      busyRef.current = true;
      setError("");
      setStatus("thinking");
      try {
        const data = await sendTurn({
          sessionId,
          agent: agentKeyword || "richa",
          message,
        });
        if (data?.session_id) setSessionId(data.session_id);
        const reply = data?.assistant_reply || "";
        appendMessages(data?.user_message || message, reply);
        // Keep "speaking" until TTS onEnd — do not force idle here.
        if (!reply) setStatus("idle");
        return data;
      } catch (err) {
        setStatus("error");
        setError(err?.message || "Failed to send message.");
        throw err;
      } finally {
        busyRef.current = false;
      }
    },
    [agentKeyword, appendMessages, sessionId, status]
  );

  const sendAudio = useCallback(
    async (blob) => {
      if (!blob?.size) return;
      if (busyRef.current || status === "thinking" || status === "bootstrapping") return;
      if (!sessionId) throw new Error("Session not started.");

      busyRef.current = true;
      setError("");
      setStatus("thinking");
      try {
        const asFile =
          blob instanceof File
            ? blob
            : new File([blob], "speech.webm", { type: blob.type || "audio/webm" });
        const data = await sendTurn({
          sessionId,
          agent: agentKeyword || "richa",
          audioFile: asFile,
        });
        if (data?.session_id) setSessionId(data.session_id);
        const reply = data?.assistant_reply || "";
        appendMessages(data?.user_message || "[Voice]", reply);
        if (!reply) setStatus("idle");
        return data;
      } catch (err) {
        setStatus("error");
        setError(err?.message || "Failed to send audio.");
        throw err;
      } finally {
        busyRef.current = false;
      }
    },
    [agentKeyword, appendMessages, sessionId, status]
  );

  const end = useCallback(async () => {
    stopRichaSpeech();
    const sid = sessionId;
    setSessionId(null);
    setMessages([]);
    setPendingHearText("");
    setError("");
    setStatus("idle");
    setAgentKeyword("richa");
    setAgentName("Richa AI");
    if (sid) {
      try {
        await resetSession(sid);
      } catch {
        /* ignore reset errors on close */
      }
    }
  }, [sessionId]);

  return {
    sessionId,
    agentKeyword,
    agentName,
    messages,
    status,
    error,
    pendingHearText,
    hearPending,
    start,
    sendText,
    sendAudio,
    end,
    setStatus,
    setError,
  };
}
