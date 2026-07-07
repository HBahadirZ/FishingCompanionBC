"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { motion } from "framer-motion";
import {
  Send,
  Square,
  MapPin,
  Loader2,
  Sparkles,
  RotateCcw,
  Wrench,
  Mic,
} from "lucide-react";
import { PageTransition } from "@/components/navigation/PageTransition";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useSpeechRecognition } from "@/hooks/useSpeechRecognition";
import {
  loadChatMessages,
  saveChatMessages,
  clearChatMessages,
} from "@/lib/db/chat";

const TOOL_LABELS: Record<string, string> = {
  "tool-getFishGuide": "Checking the BC fish guide",
  "tool-searchWaters": "Looking up water bodies",
  "tool-getStocking": "Checking stocking records",
  "tool-getConditions": "Reading fishing conditions",
  "tool-getTides": "Fetching tide times",
  "tool-geocodePlace": "Locating that place",
};

function toolLabel(type: string): string {
  return TOOL_LABELS[type] ?? "Working on it";
}

interface MessageBubbleProps {
  message: UIMessage;
}

function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user";

  const textParts = message.parts.filter(
    (p): p is { type: "text"; text: string } => p.type === "text",
  );
  const toolParts = message.parts.filter((p) => p.type.startsWith("tool-"));

  const text = textParts.map((p) => p.text).join("");

  return (
    <div
      className={cn(
        "flex w-full",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
          isUser
            ? "rounded-br-sm bg-primary text-primary-foreground"
            : "rounded-bl-sm bg-card text-card-foreground border border-border",
        )}
      >
        {!isUser && toolParts.length > 0 && !text && (
          <div className="flex flex-col gap-1">
            {toolParts.map((p, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 text-xs text-muted-foreground"
              >
                <Wrench className="h-3 w-3" />
                <span>{toolLabel(p.type)}…</span>
              </div>
            ))}
          </div>
        )}
        {text && <div className="whitespace-pre-wrap">{text}</div>}
      </div>
    </div>
  );
}

export function ChatPageClient() {
  const [input, setInput] = useState("");
  const [restored, setRestored] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [locating, setLocating] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat" }),
    [],
  );

  const { messages, sendMessage, status, stop, setMessages, error } = useChat({
    transport,
  });

  const busy = status === "submitted" || status === "streaming";

  function locationHint(): string {
    if (!coords) return "";
    return `\n\n(My current location is approximately latitude ${coords.lat.toFixed(4)}, longitude ${coords.lng.toFixed(4)}.)`;
  }

  function submit(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    sendMessage({ text: trimmed + locationHint() });
    setInput("");
  }

  const {
    supported: speechSupported,
    listening,
    interimTranscript,
    error: speechError,
    toggle: toggleSpeech,
    stop: stopSpeech,
    clearError: clearSpeechError,
  } = useSpeechRecognition({
    onFinalTranscript: (text) => submit(text),
  });

  useEffect(() => {
    if (busy && listening) stopSpeech();
  }, [busy, listening, stopSpeech]);

  useEffect(() => {
    let cancelled = false;
    loadChatMessages()
      .then((saved) => {
        if (!cancelled && saved.length) setMessages(saved);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setRestored(true);
      });
    return () => {
      cancelled = true;
    };
  }, [setMessages]);

  useEffect(() => {
    if (!restored) return;
    saveChatMessages(messages).catch(() => {});
  }, [messages, restored]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, status]);

  function handleUseLocation() {
    if (!("geolocation" in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  }

  async function handleNewChat() {
    stop();
    stopSpeech();
    setMessages([]);
    await clearChatMessages().catch(() => {});
  }

  const isEmpty = messages.length === 0;

  return (
    <PageTransition>
      <div className="flex h-[calc(100dvh-4rem)] min-h-0 flex-col">
        <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            <div>
              <h1 className="text-sm font-semibold leading-tight">
                Fishing Assistant
              </h1>
              <p className="text-xs text-muted-foreground">
                BC tidal & freshwater
              </p>
            </div>
          </div>
          {!isEmpty && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleNewChat}
              className="text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New chat
            </Button>
          )}
        </header>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto overscroll-contain px-4 py-4"
        >
          {isEmpty ? (
            <div className="mx-auto flex max-w-md flex-col items-center gap-4 pt-8 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
                <Sparkles className="h-7 w-7 text-primary" />
              </div>
              <div>
                <h2 className="text-base font-semibold">
                  Ask me anything about fishing in BC
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Species, spots, seasons, stocking, tides, conditions, and
                  regulation guidance for tidal and freshwater.
                </p>
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-lg flex-col gap-3">
              {messages.map((m) => (
                <MessageBubble key={m.id} message={m} />
              ))}
              {status === "submitted" && (
                <div className="flex justify-start">
                  <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm border border-border bg-card px-4 py-2.5 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Thinking…
                  </div>
                </div>
              )}
              {error && (
                <div className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                  Something went wrong. Please try again.
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-border bg-background/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-lg items-end gap-2">
            <button
              type="button"
              onClick={handleUseLocation}
              title="Use my location"
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border transition-colors",
                coords
                  ? "border-primary/50 bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-accent",
              )}
            >
              {locating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <MapPin className="h-4 w-4" />
              )}
            </button>
            {speechSupported && (
              <button
                type="button"
                onClick={() => {
                  clearSpeechError();
                  if (!busy) toggleSpeech();
                }}
                disabled={busy}
                title={listening ? "Stop listening" : "Speak your question"}
                aria-label={listening ? "Stop listening" : "Speak your question"}
                aria-pressed={listening}
                className={cn(
                  "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors",
                  listening
                    ? "border-destructive/50 bg-destructive/10 text-destructive animate-pulse"
                    : "border-border text-muted-foreground hover:bg-accent",
                  busy && "pointer-events-none opacity-50",
                )}
              >
                <Mic className="h-4 w-4" />
              </button>
            )}
            <form
              className="flex flex-1 items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                submit(input);
              }}
            >
              <textarea
                value={listening ? interimTranscript || input : input}
                onChange={(e) => {
                  if (!listening) setInput(e.target.value);
                }}
                readOnly={listening}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (!listening) submit(input);
                  }
                }}
                rows={1}
                placeholder={
                  listening ? "Listening…" : "Ask about fishing in BC…"
                }
                className="max-h-32 min-h-[40px] flex-1 resize-none rounded-lg border border-border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              {busy ? (
                <motion.div whileTap={{ scale: 0.96 }}>
                  <Button
                    type="button"
                    size="icon"
                    variant="secondary"
                    onClick={() => stop()}
                    aria-label="Stop"
                  >
                    <Square className="h-4 w-4" />
                  </Button>
                </motion.div>
              ) : (
                <motion.div whileTap={{ scale: 0.96 }}>
                  <Button
                    type="submit"
                    size="icon"
                    disabled={!input.trim()}
                    aria-label="Send"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </motion.div>
              )}
            </form>
          </div>
          {coords && (
            <p className="mx-auto mt-1.5 max-w-lg text-[10px] text-muted-foreground">
              Location shared with the assistant for nearby suggestions.
            </p>
          )}
          {speechError && (
            <p className="mx-auto mt-1.5 max-w-lg text-[10px] text-destructive">
              {speechError}
            </p>
          )}
          {listening && (
            <p className="mx-auto mt-1.5 max-w-lg text-[10px] text-primary">
              Tap the microphone again when you are done speaking.
            </p>
          )}
        </div>
      </div>
    </PageTransition>
  );
}
