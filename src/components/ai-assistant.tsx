import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import type { ChatStatus, UIMessage } from "ai";
import { List, MessageSquarePlus, Trash2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  createAiThread,
  deleteAiThread,
  getAiThread,
  listAiThreads,
} from "@/lib/ai-chat.functions";
import assistantAsset from "@/assets/ai-assistant.jpg.asset.json";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputFooter,
  PromptInputSubmit,
  PromptInputTextarea,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { Button } from "@/components/ui/button";
import "./ai-assistant.css";

type Thread = Awaited<ReturnType<typeof listAiThreads>>[number];
type ContextReader = () => Promise<unknown>;
const textOf = (m: UIMessage) =>
  m.parts
    .filter((p) => p.type === "text")
    .map((p) => p.text)
    .join("");
const userMessage = (id: string, text: string): UIMessage => ({
  id,
  role: "user",
  parts: [{ type: "text", text }],
});
type StoredMessage = Awaited<ReturnType<typeof getAiThread>>["messages"][number];
function storedToUi(message: StoredMessage): UIMessage {
  if (message.role !== "user" && message.role !== "assistant")
    throw new Error("Чатын мессежийн төрөл буруу байна.");
  const parts = Array.isArray(message.parts)
    ? message.parts.flatMap((part) => {
        if (!part || typeof part !== "object" || Array.isArray(part)) return [];
        const record = part as Record<string, unknown>;
        return record["type"] === "text" && typeof record["text"] === "string"
          ? [{ type: "text" as const, text: record["text"] }]
          : [];
      })
    : [];
  return { id: message.id, role: message.role, parts };
}

function ChatWindow({
  threadId,
  onChanged,
  readContext,
}: {
  threadId: string;
  onChanged: () => void;
  readContext: ContextReader;
}) {
  const loadThread = useServerFn(getAiThread);
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const textarea = useRef<HTMLTextAreaElement>(null);
  const abort = useRef<AbortController | null>(null);
  const busy = status === "submitted" || status === "streaming";

  const focus = useCallback(() => {
    window.setTimeout(() => textarea.current?.focus(), 0);
  }, []);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setMessages([]);
    setStatus("ready");
    loadThread({ data: { threadId } })
      .then((result) => {
        if (!active) return;
        setMessages(result.messages.map(storedToUi));
        setLoading(false);
        focus();
      })
      .catch(() => {
        if (active) {
          setError("Энэ чатыг нээж чадсангүй. Бүртгэл эсвэл холбоосоо шалгана уу.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      abort.current?.abort();
    };
  }, [threadId, loadThread, focus]);

  useEffect(() => {
    if (!loading && !busy) focus();
  }, [loading, busy, focus]);

  async function send(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    const clientId = crypto.randomUUID(),
      optimisticId = crypto.randomUUID();
    setMessages((old) => [...old, userMessage(optimisticId, clean)]);
    setStatus("submitted");
    setError("");
    focus();
    const controller = new AbortController();
    abort.current = controller;
    try {
      const [{ data: sessionData }, financeContext] = await Promise.all([
        supabase.auth.getSession(),
        readContext(),
      ]);
      const token = sessionData.session?.access_token;
      if (!token) throw new Error("Нэвтрэх шаардлагатай.");
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ threadId, clientId, message: clean, financeContext }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error || "AI туслах одоогоор хариу өгч чадсангүй.");
      }
      const reader = response.body.getReader(),
        decoder = new TextDecoder();
      let buffer = "",
        assistantId = "",
        completed = false;
      const append = (delta: string) => {
        if (!assistantId) {
          assistantId = `streaming-${clientId}`;
          setMessages((old) => [
            ...old,
            { id: assistantId, role: "assistant", parts: [{ type: "text", text: delta }] },
          ]);
        } else
          setMessages((old) =>
            old.map((m) =>
              m.id === assistantId
                ? { ...m, parts: [{ type: "text", text: textOf(m) + delta }] }
                : m,
            ),
          );
      };
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as {
            type: string;
            delta?: string;
            messageId?: string;
            error?: string;
          };
          if (event.type === "text-delta" && event.delta) {
            setStatus("streaming");
            append(event.delta);
          }
          if (event.type === "done" && event.messageId) {
            completed = true;
            setMessages((old) =>
              old.map((m) => (m.id === assistantId ? { ...m, id: event.messageId! } : m)),
            );
            setStatus("ready");
            onChanged();
          }
          if (event.type === "error")
            throw new Error(event.error || "Хариулт үүсгэхэд алдаа гарлаа.");
        }
      }
      if (!completed) throw new Error("AI хариулт бүрэн дууссангүй. Дахин оролдоно уу.");
      setStatus("ready");
      onChanged();
    } catch (e) {
      if (controller.signal.aborted) {
        setStatus("ready");
        setError("Хариултыг зогсоолоо. Бүрэн бус хариу хадгалагдахгүй.");
      } else {
        setStatus("error");
        setError(e instanceof Error ? e.message : "Алдаа гарлаа. Дахин оролдоно уу.");
      }
    } finally {
      abort.current = null;
      focus();
    }
  }

  if (loading) return <div className="ai-chat-loading">Чатыг нээж байна…</div>;
  return (
    <>
      <Conversation>
        <ConversationContent>
          {messages.length === 0 && (
            <ConversationEmptyState>
              <img
                className="ai-persona"
                src={assistantAsset.url}
                alt="MPFinance AI санхүүгийн туслах"
              />
              <div>
                <h3 className="font-medium">Сайн байна уу? Би таны санхүүгийн туслах.</h3>
                <p className="mt-1 text-muted-foreground text-sm">
                  Орлого, зарлага, цалин, төлөвлөгөө болон арилжааныхаа талаар асуугаарай.
                </p>
              </div>
              <div className="ai-quick">
                {[
                  "Энэ сарын зарлагаа дүн шинжилгээ хий",
                  "Цалингийн үлдэгдлээ тайлбарла",
                  "Арилжааны үр дүнгээ тоймла",
                ].map((q) => (
                  <button key={q} type="button" onClick={() => void send(q)}>
                    {q}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          )}
          {messages.map((m, index) => (
            <Message key={m.id} from={m.role}>
              {m.role === "assistant" && (
                <img
                  src={assistantAsset.url}
                  alt=""
                  className="size-7 rounded-full bg-secondary object-cover object-top"
                />
              )}
              <MessageContent className="group-[.is-user]:bg-primary group-[.is-user]:text-primary-foreground">
                {m.parts.map((part, i) =>
                  part.type === "text" ? (
                    <MessageResponse
                      key={i}
                      isAnimating={busy && m.role === "assistant" && index === messages.length - 1}
                    >
                      {part.text}
                    </MessageResponse>
                  ) : null,
                )}
              </MessageContent>
            </Message>
          ))}
          {status === "submitted" && (
            <Shimmer className="text-sm">Таны бүртгэлийг уншиж, хариу бэлдэж байна…</Shimmer>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>
      {error && (
        <div className="ai-inline-error" role="alert">
          {error}
        </div>
      )}
      <div className="ai-composer">
        <PromptInput onSubmit={({ text }) => send(text)}>
          <PromptInputTextarea
            ref={textarea}
            placeholder="Санхүүгийнхаа талаар асууна уу…"
            disabled={busy}
          />
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit status={status} onStop={() => abort.current?.abort()} />
          </PromptInputFooter>
        </PromptInput>
        <p className="ai-composer-note">
          AI зөвлөгөө нь ерөнхий мэдээлэл бөгөөд ашиг, алдагдлыг баталгаажуулахгүй. Шийдвэрээ өөрөө
          шалгаж гаргана уу.
        </p>
      </div>
    </>
  );
}

export function AiAssistant({
  threadId,
  readContext,
}: {
  threadId?: string;
  readContext: ContextReader;
}) {
  const navigate = useNavigate();
  const createThread = useServerFn(createAiThread),
    listThreads = useServerFn(listAiThreads),
    removeThread = useServerFn(deleteAiThread);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [creating, setCreating] = useState(false),
    [error, setError] = useState(""),
    [showThreads, setShowThreads] = useState(false);
  const open = Boolean(threadId);
  const refresh = useCallback(() => {
    listThreads()
      .then(setThreads)
      .catch(() => setError("Чатын жагсаалтыг уншиж чадсангүй."));
  }, [listThreads]);
  useEffect(() => {
    if (open) refresh();
  }, [open, refresh]);

  async function newThread() {
    if (creating) return;
    setCreating(true);
    setError("");
    try {
      const thread = await createThread({ data: {} });
      await navigate({ to: "/chat/$threadId", params: { threadId: thread.id } });
    } catch {
      setError("Шинэ чат үүсгэж чадсангүй. Нэвтэрсэн эсэхээ шалгана уу.");
    } finally {
      setCreating(false);
    }
  }
  async function remove(id: string) {
    if (!window.confirm("Энэ чат болон бүх хариултыг устгах уу?")) return;
    try {
      await removeThread({ data: { threadId: id } });
      refresh();
      if (id === threadId) await navigate({ to: "/" });
    } catch {
      setError("Чатыг устгаж чадсангүй.");
    }
  }
  if (!open)
    return (
      <>
        {error && (
          <div className="ai-error-launch" role="alert">
            {error}
          </div>
        )}
        <button
          type="button"
          className="ai-launch"
          onClick={() => void newThread()}
          disabled={creating}
          aria-label="AI санхүүгийн туслахыг нээх"
        >
          <img src={assistantAsset.url} alt="" />
          <span>
            <b>{creating ? "Чат үүсгэж байна…" : "AI туслах"}</b>
            <small>Санхүүгийн бодит бүртгэлдээ асуугаарай</small>
          </span>
        </button>
      </>
    );
  return (
    <div className="ai-overlay">
      <section
        className={`ai-panel ${showThreads ? "threads-open" : ""}`}
        aria-label="AI санхүүгийн туслах"
      >
        <aside className="ai-side">
          <div className="ai-side-head">
            <b>Миний чатууд</b>
            <button type="button" onClick={() => void newThread()}>
              <MessageSquarePlus className="mr-1 inline size-3" />
              Шинэ
            </button>
          </div>
          <div className="ai-thread-list">
            {threads.map((thread) => (
              <div
                className={`ai-thread-row ${thread.id === threadId ? "active" : ""}`}
                key={thread.id}
              >
                <button
                  type="button"
                  className="ai-thread-select"
                  onClick={() => {
                    setShowThreads(false);
                    void navigate({ to: "/chat/$threadId", params: { threadId: thread.id } });
                  }}
                >
                  <span>{thread.title}</span>
                  <small>{new Date(thread.updatedAt).toLocaleDateString("mn-MN")}</small>
                </button>
                <button
                  type="button"
                  className="ai-thread-delete"
                  aria-label={`${thread.title} чатыг устгах`}
                  onClick={() => void remove(thread.id)}
                >
                  <Trash2 className="mx-auto size-3.5" />
                </button>
              </div>
            ))}
          </div>
        </aside>
        <div className="ai-main">
          <header className="ai-head">
            <button
              type="button"
              className="ai-mobile-threads"
              aria-label="Чатуудын жагсаалт"
              onClick={() => setShowThreads(!showThreads)}
            >
              <List className="size-4" />
            </button>
            <img src={assistantAsset.url} alt="AI туслахын дүр" />
            <div className="ai-head-title">
              <b>MPFinance AI</b>
              <span>Таны хувийн санхүүгийн шинжээч</span>
            </div>
            <div className="ai-head-actions">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="AI туслахыг хаах"
                onClick={() => void navigate({ to: "/" })}
              >
                <X />
              </Button>
            </div>
          </header>
          <ChatWindow
            key={threadId}
            threadId={threadId!}
            onChanged={refresh}
            readContext={readContext}
          />
        </div>
      </section>
    </div>
  );
}
