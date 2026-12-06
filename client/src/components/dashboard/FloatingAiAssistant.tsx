"use client";

import { useState } from "react";
import Link from "next/link";
import { Bot, ExternalLink, Loader2, Send, Sparkles, X } from "lucide-react";
import { useTranslations } from "next-intl";
import ReactMarkdown from "react-markdown";
import { useDispatch, useSelector } from "react-redux";
import remarkGfm from "remark-gfm";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useUser } from "@/context/UserContext";
import { hasPermission } from "@/lib/constants";
import { getErrorMessage, useAskAiMutation } from "@/store/api/tradoraApi";
import { setAiDrawerOpen } from "@/store/slices/appSlice";
import { RootState } from "@/store/store";

interface LocalMsg {
  role: "USER" | "ASSISTANT";
  content: string;
  sources?: Array<Record<string, unknown>>;
}

export function FloatingAiAssistant() {
  const t = useTranslations("ai");
  const dispatch = useDispatch();
  const open = useSelector((s: RootState) => s.app.aiDrawerOpen);
  const { activeOrganization, memberRole } = useUser();
  const [askAi, { isLoading }] = useAskAiMutation();

  const [question, setQuestion] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<LocalMsg[]>([]);

  if (!activeOrganization || !hasPermission(memberRole, "ai:chat")) return null;

  const sendQuestion = async (text: string) => {
    const clean = text.trim();
    if (!clean || isLoading) return;
    setMessages((prev) => [...prev, { role: "USER", content: clean }]);
    setQuestion("");

    try {
      const res = await askAi({ question: clean, conversationId }).unwrap();
      setConversationId(res.data.conversationId);
      setMessages((prev) => [
        ...prev,
        {
          role: "ASSISTANT",
          content: res.data.answer,
          sources: res.data.sources,
        },
      ]);
    } catch (err) {
      toast.error(getErrorMessage(err, "AI assistant unavailable"));
    }
  };

  return (
    <div className="no-print fixed bottom-5 right-5 z-50">
      {!open ? (
        <Button
          onClick={() => dispatch(setAiDrawerOpen(true))}
          size="lg"
          className="h-13 gap-2 rounded-full px-5 shadow-lg shadow-primary/25 transition-transform hover:scale-[1.03]"
          aria-label={t("floatingTitle")}
        >
          <span className="relative flex items-center">
            <Bot className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 size-2 animate-pulse rounded-full bg-accent" />
          </span>
          <span className="hidden text-sm font-semibold sm:inline">{t("floatingTitle")}</span>
        </Button>
      ) : (
        <div className="animate-fade-up flex h-[540px] w-[360px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-2xl sm:w-[420px]">
          <div className="relative flex items-center justify-between overflow-hidden bg-gradient-to-br from-primary to-primary-dark px-4 py-3.5 text-primary-foreground">
            <div className="pointer-events-none absolute -right-6 -top-8 size-24 rounded-full bg-white/10 blur-xl" />
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg bg-white/15">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="flex flex-col">
                <span className="text-sm font-semibold leading-tight">{t("floatingTitle")}</span>
                <span className="text-[11px] leading-tight text-primary-foreground/75">
                  AI copilot
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-primary-foreground hover:bg-white/15"
                asChild
              >
                <Link
                  href="/dashboard/ai-assistant"
                  onClick={() => dispatch(setAiDrawerOpen(false))}
                  title="Open full AI workspace"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-primary-foreground hover:bg-white/15"
                onClick={() => dispatch(setAiDrawerOpen(false))}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="no-scrollbar flex-1 space-y-3 overflow-y-auto bg-muted/25 p-3.5 text-xs">
            {messages.length === 0 ? (
              <div className="space-y-2.5 py-3">
                <p className="text-xs font-semibold text-muted-foreground">{t("suggestedTitle")}</p>
                {[t("q1"), t("q2"), t("q3"), t("q4")].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendQuestion(q)}
                    className="group block w-full rounded-xl border border-border/70 bg-card p-3 text-left text-xs shadow-xs transition-all hover:border-primary/50 hover:shadow-sm"
                  >
                    <span className="flex items-start gap-2">
                      <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary/70" />
                      <span>{q}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl p-3 shadow-xs ${
                    m.role === "USER"
                      ? "ml-8 bg-primary text-primary-foreground"
                      : "mr-4 border border-border/70 bg-card text-foreground"
                  }`}
                >
                  <div className="prose prose-xs dark:prose-invert max-w-none">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                  </div>
                  {m.sources && m.sources.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1 border-t border-border/60 pt-2">
                      {m.sources.map((s, sIdx) => (
                        <Badge key={sIdx} variant="outline" className="text-[10px]">
                          {s.type === "database"
                            ? `DB: ${String(s.label)}`
                            : `Doc: ${String(s.title)}`}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
            {isLoading && (
              <div className="flex items-center gap-2 rounded-full border border-border/70 bg-card px-3 py-2 text-xs text-muted-foreground shadow-xs">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                <span>{t("thinking")}</span>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendQuestion(question);
            }}
            className="flex items-center gap-2 border-t border-border/70 bg-card p-2.5"
          >
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={t("placeholder")}
              className="h-10 rounded-xl text-xs"
            />
            <Button
              type="submit"
              size="icon"
              className="size-10 shrink-0 rounded-xl"
              disabled={isLoading}
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}
