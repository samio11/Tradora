"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bot,
  Database,
  FileText,
  Loader2,
  MessageSquarePlus,
  Send,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/context/UserContext";
import { API_BASE_URL } from "@/lib/constants";
import {
  getErrorMessage,
  tradoraApi,
  useDeleteConversationMutation,
  useGetConversationByIdQuery,
  useGetConversationsQuery,
} from "@/store/api/tradoraApi";
import { useDispatch } from "react-redux";
import { AIMessage } from "@/types";

interface ChatBubble {
  id: string;
  role: "USER" | "ASSISTANT";
  content: string;
  sources?: AIMessage["sources"];
}

export default function AiAssistantPage() {
  const t = useTranslations("ai");
  const dispatch = useDispatch();
  const { activeOrganization } = useUser();

  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatBubble[]>([]);
  const [question, setQuestion] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const { data: convListData, isLoading: loadingConvs } = useGetConversationsQuery(undefined, {
    skip: !activeOrganization,
  });

  const { data: activeConvData, isFetching: loadingMessages } = useGetConversationByIdQuery(
    activeConversationId ?? "",
    { skip: !activeConversationId || streaming }
  );

  const [deleteConversation, { isLoading: deleting }] = useDeleteConversationMutation();

  useEffect(() => {
    if (activeConvData?.data?.messages && !streaming) {
      setMessages(
        activeConvData.data.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          sources: m.sources,
        }))
      );
    }
  }, [activeConvData, streaming]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const startNewChat = () => {
    setActiveConversationId(undefined);
    setMessages([]);
  };

  const sendQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (!clean || streaming || !activeOrganization) return;

    const userBubbleId = `user-${Date.now()}`;
    const assistantBubbleId = `assistant-${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      { id: userBubbleId, role: "USER", content: clean },
      { id: assistantBubbleId, role: "ASSISTANT", content: "" },
    ]);
    setQuestion("");
    setStreaming(true);

    try {
      const response = await fetch(`${API_BASE_URL}/ai/chat`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "x-organization-id": activeOrganization.id,
        },
        body: JSON.stringify({
          question: clean,
          ...(activeConversationId ? { conversationId: activeConversationId } : {}),
          stream: true,
        }),
      });

      if (!response.ok) {
        const errBody = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(errBody.message || `AI request failed (${response.status})`);
      }

      const contentType = response.headers.get("content-type") || "";
      if (contentType.includes("text/event-stream") && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const rawEvent of events) {
            const line = rawEvent.trim();
            if (!line.startsWith("data:")) continue;
            const jsonText = line.replace(/^data:\s*/, "");
            if (!jsonText) continue;

            try {
              const payload = JSON.parse(jsonText) as {
                type: "meta" | "delta" | "done";
                conversationId?: string;
                sources?: AIMessage["sources"];
                content?: string;
              };

              if (payload.type === "meta") {
                if (payload.conversationId) setActiveConversationId(payload.conversationId);
                if (payload.sources) {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantBubbleId ? { ...m, sources: payload.sources } : m
                    )
                  );
                }
              } else if (payload.type === "delta" && payload.content) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantBubbleId
                      ? { ...m, content: m.content + payload.content }
                      : m
                  )
                );
              }
            } catch {
              // ignore malformed chunk
            }
          }
        }
      } else {
        const json = (await response.json()) as {
          data: {
            conversationId: string;
            answer: string;
            sources?: AIMessage["sources"];
          };
        };
        setActiveConversationId(json.data.conversationId);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantBubbleId
              ? { ...m, content: json.data.answer, sources: json.data.sources }
              : m
          )
        );
      }

      dispatch(tradoraApi.util.invalidateTags(["AI"]));
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to get AI response";
      toast.error(msg);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantBubbleId
            ? { ...m, content: `Error: ${msg}` }
            : m
        )
      );
    } finally {
      setStreaming(false);
    }
  };

  const conversations = convListData?.data ?? [];

  return (
    <div className="space-y-4">
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        icon={<Bot className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" asChild>
              <Link href="/dashboard/documents" className="gap-1.5">
                <FileText className="h-4 w-4" />
                Knowledge Base
              </Link>
            </Button>
            <Button size="sm" onClick={startNewChat} className="gap-1.5">
              <MessageSquarePlus className="h-4 w-4" />
              {t("newChat")}
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Conversation History Sidebar */}
        <div className="flex max-h-[680px] flex-col overflow-hidden rounded-xl border border-border/70 bg-card p-3 shadow-xs lg:col-span-3">
          <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t("conversations")}
          </p>
          <div className="flex-1 space-y-1 overflow-y-auto no-scrollbar">
            {loadingConvs ? (
              <p className="px-2 py-4 text-xs text-muted-foreground">Loading...</p>
            ) : conversations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-muted-foreground">
                No previous conversations yet.
              </p>
            ) : (
              conversations.map((conv) => {
                const isSelected = conv.id === activeConversationId;
                return (
                  <div
                    key={conv.id}
                    className={`group flex items-center justify-between gap-1 rounded-lg px-2.5 py-2 text-xs transition ${
                      isSelected
                        ? "bg-primary/10 font-medium text-primary"
                        : "hover:bg-muted/60"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveConversationId(conv.id)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate">{conv.title}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {new Date(conv.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-6 w-6 opacity-60 hover:text-destructive group-hover:opacity-100"
                      onClick={() => setDeleteId(conv.id)}
                      aria-label={t("clearChat")}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex h-[680px] flex-col overflow-hidden rounded-xl border border-border/70 bg-card shadow-xs lg:col-span-9">
          <div className="relative flex items-center justify-between overflow-hidden border-b border-border/70 px-4 py-3">
            <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-primary/10 blur-3xl" />
            <div className="relative flex items-center gap-2.5">
              <div className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-sm">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">{activeOrganization?.name}</p>
                <p className="text-[11px] text-muted-foreground">
                  Tenant-isolated RAG ({activeOrganization?.currency})
                </p>
              </div>
            </div>
            {activeConversationId && (
              <Button
                size="sm"
                variant="ghost"
                className="relative h-7 gap-1 text-xs text-destructive"
                onClick={() => setDeleteId(activeConversationId)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t("clearChat")}
              </Button>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {loadingMessages ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Loading conversation...
              </div>
            ) : messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-xl flex-col justify-center space-y-4">
                <div className="text-center">
                  <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-primary to-accent text-white shadow-md shadow-primary/20">
                    <Bot className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-semibold">{t("suggestedTitle")}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{t("subtitle")}</p>
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {[t("q1"), t("q2"), t("q3"), t("q4")].map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendQuestion(q)}
                      className="rounded-xl border border-border/70 bg-background p-3 text-left text-xs transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/[0.03] hover:shadow-sm"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "USER" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                      m.role === "USER"
                        ? "bg-primary text-primary-foreground"
                        : "border bg-muted/40 text-foreground"
                    }`}
                  >
                    {m.role === "ASSISTANT" && !m.content && streaming ? (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>{t("thinking")}</span>
                      </div>
                    ) : (
                      <div className="prose prose-sm dark:prose-invert max-w-none">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                      </div>
                    )}

                    {m.sources && m.sources.length > 0 && (
                      <div className="mt-3 border-t pt-2">
                        <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                          {t("sources")}
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {m.sources.map((src, idx) => (
                            <Badge key={idx} variant="outline" className="gap-1 text-[10px]">
                              {src.type === "database" ? (
                                <>
                                  <Database className="h-2.5 w-2.5 text-primary" />
                                  {src.label}
                                </>
                              ) : (
                                <>
                                  <FileText className="h-2.5 w-2.5 text-accent" />
                                  {src.title || src.fileName}
                                  {src.chunkIndex !== undefined ? ` #${src.chunkIndex}` : ""}
                                </>
                              )}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(question);
            }}
            className="flex items-center gap-2 border-t bg-card p-3"
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t("placeholder")}
              disabled={streaming}
              className="h-10 rounded-xl"
            />
            <Button type="submit" disabled={streaming || !question.trim()} className="h-10 gap-1.5 rounded-xl">
              {streaming ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              <span className="hidden sm:inline">{t("send")}</span>
            </Button>
          </form>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(o) => !o && setDeleteId(null)}
        loading={deleting}
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await deleteConversation(deleteId).unwrap();
            if (deleteId === activeConversationId) {
              setActiveConversationId(undefined);
              setMessages([]);
            }
            toast.success("Conversation deleted");
            setDeleteId(null);
          } catch (err) {
            toast.error(getErrorMessage(err, "Failed to delete conversation"));
          }
        }}
      />
    </div>
  );
}
