import React from "react";

export default function ChatQuickReplies({ replies = [], onSelect, disabled = false }) {
  if (!Array.isArray(replies) || replies.length === 0) return null;

  return (
    <div
      data-testid="chat-quick-replies"
      className="flex flex-wrap gap-1.5 px-3 py-2 border-t border-brand-50 bg-surface/80"
    >
      {replies.map((label) => (
        <button
          key={label}
          type="button"
          disabled={disabled}
          onClick={() => onSelect?.(label)}
          className="rounded-full border border-brand-200 bg-white px-3 py-1 text-[11px] font-medium text-wine hover:bg-brand-50 hover:border-wine/50 disabled:opacity-50 transition-colors text-left"
        >
          {label}
        </button>
      ))}
    </div>
  );
}
