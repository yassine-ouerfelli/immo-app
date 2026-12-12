"use client";

import { useState } from "react";
import { ChatIcon, XIcon } from "@/components/icons";
import { ChatBox } from "./ChatBox";

export function ChatWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed right-5 bottom-5 z-50 flex flex-col items-end gap-3">
      {/* Hidden instead of removed, so the conversation stays when the window is closed */}
      <div
        className={`${open ? "flex" : "hidden"} h-[32rem] max-h-[75vh] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-xl`}
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <p className="text-sm font-semibold">Ask your portfolio</p>
          <button onClick={() => setOpen(false)} aria-label="Close chat" className="text-muted hover:text-ink">
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        <ChatBox />
      </div>

      <button
        onClick={() => setOpen(!open)}
        aria-label={open ? "Close chat" : "Ask a question"}
        className="flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-lg hover:bg-brand-dark"
      >
        {open ? <XIcon className="h-6 w-6" /> : <ChatIcon className="h-6 w-6" />}
      </button>
    </div>
  );
}
