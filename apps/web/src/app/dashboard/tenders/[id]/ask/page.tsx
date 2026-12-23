"use client";

import { use, useEffect, useState, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import { formatDateTime } from "@/lib/utils";
import { clearRAGHistory, getRAGHistory, queryRAG } from "@/lib/api/rag";
import type { RAGMessage } from "@/types";

const presetQuestions = [
  "What is the submission deadline and how must the bid be submitted?",
  "What documents must be included in the bid?",
  "What are the technical qualification requirements?",
  "Is a bid bond (caution provisoire) required? How much?",
];

export default function AskPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [messages, setMessages] = useState<RAGMessage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [querying, setQuerying] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const handleQuery = async (question?: string) => {
    const userQuery = question || query.trim();
    if (!userQuery || querying) return;
    
    setQuery("");
    setQuerying(true);
    setError(null);
    const userMessage: RAGMessage = {
      id: `local-${Date.now()}`,
      tender_id: id,
      role: "user",
      content: userQuery,
      created_at: new Date().toISOString(),
    };
    setMessages((current) => [...current, userMessage]);
    try {
      const answer = await queryRAG(id, userQuery);
      setMessages((current) => [
        ...current,
        {
          id: `local-${Date.now()}-answer`,
          tender_id: id,
          role: "assistant",
          content: answer.answer,
          sources: answer.sources,
          created_at: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "The assistant could not answer");
    } finally {
      setQuerying(false);
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearRAGHistory(id);
      setMessages([]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to clear history");
    }
  };

  useEffect(() => {
    getRAGHistory(id)
      .then(setMessages)
      .catch(() => setMessages([]));
  }, [id]);

  useEffect(() => {
    // Only once there is a conversation, and only inside the chat panel: scrolling the window on
    // page load pushed the tender header out of view.
    if (messages.length === 0 && !querying) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, querying]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-ink">Ask the tender</h2>
          <p className="text-ink-2 mt-1">Answers in English or French, each one cited to the clause it comes from.</p>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => void handleClearHistory()}>
            <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Clear
          </Button>
        )}
      </div>

      <Card className="flex flex-col h-[calc(100vh-280px)]">
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center">
              <div className="w-16 h-16 rounded-full bg-brand-soft flex items-center justify-center mb-4">
                <svg className="w-8 h-8 text-brand" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <h3 className="font-headline text-lg font-bold text-ink mb-2">Ask about this tender</h3>
              <p className="text-sm text-ink-2 max-w-md mb-6">
                Get instant answers to questions about the tender document.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {presetQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleQuery(q)}
                    disabled={querying}
                    className="text-sm px-4 py-2 rounded-full border border-line-strong bg-white text-ink-2 hover:bg-brand-softer hover:border-brand transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[70%] rounded-2xl px-4 py-3 ${
                    message.role === "user"
                      ? "bg-ink hover:bg-ink/90 text-white"
                      : "bg-brand-soft text-ink"
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  <p
                    className={`text-xs mt-2 ${
                      message.role === "user" ? "text-white/70" : "text-ink-3"
                    }`}
                  >
                    {formatDateTime(message.created_at)}
                  </p>
                  {message.sources && message.sources.length > 0 && message.role === "assistant" && (
                    <div className="mt-3 pt-3 border-t border-line-strong/30">
                      <p className="text-[10px] uppercase tracking-wider font-bold text-ink-3 mb-2">Sources</p>
                      <div className="space-y-2">
                        {message.sources.map((source, idx) => (
                          <div key={idx} className="text-xs bg-white rounded-lg p-2">
                            <p className="font-semibold text-brand">
                              {source.page ? `Page ${source.page} · ` : ""}{source.section}
                              {source.relevance ? ` · ${Math.round(source.relevance * 100)}% match` : ""}
                            </p>
                            <p className="text-ink-2 mt-1">{source.excerpt}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {querying && (
            <div className="flex justify-start">
              <div className="bg-brand-soft rounded-2xl px-4 py-3">
                <div className="flex items-center gap-2">
                  <Spinner size="sm" />
                  <span className="text-sm text-ink-2">Thinking...</span>
                </div>
              </div>
            </div>
          )}
          {error && (
            <div className="p-3 bg-danger-soft text-danger rounded-xl text-sm">{error}</div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="border-t border-line-strong/20 p-4">
          <form onSubmit={(e) => { e.preventDefault(); handleQuery(); }} className="flex gap-3">
            <Textarea
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ask a question about this tender..."
              className="flex-1"
              rows={2}
              disabled={querying}
            />
            <Button type="submit" variant="primary" disabled={querying || !query.trim()}>
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}