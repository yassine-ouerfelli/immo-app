"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChatMessage, type Message } from "./ChatMessage";

export function ChatBox() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLLIElement>(null);

  // Keep the newest message in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = input.trim();
    if (!question || loading) return;

    setMessages((prev) => [...prev, { role: "user", text: question }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      const reply: Message = res.ok
        ? { role: "assistant", text: data.answer }
        : { role: "assistant", text: data.error ?? "Something went wrong.", isError: true };
      setMessages((prev) => [...prev, reply]);
    } catch {
      // fetch itself failed: server not running or no internet
      setMessages((prev) => [...prev, { role: "assistant", text: "The server could not be reached.", isError: true }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ul className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
        {messages.length === 0 && (
          <li className="text-sm text-muted">
            Ask about your tenants, leases or rents, e.g. &quot;Who lives in Hauptstraße 5?&quot;
          </li>
        )}
        {messages.map((m, i) => (
          <ChatMessage key={i} message={m} />
        ))}
        {loading && <li className="text-sm text-muted">Thinking…</li>}
        <li ref={endRef} aria-hidden="true" />
      </ul>

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-line p-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask a question…"
          maxLength={1000}
          className="min-w-0 flex-1 rounded-lg border border-line px-3 py-2 text-sm outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
