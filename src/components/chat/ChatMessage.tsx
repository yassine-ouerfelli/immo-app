export type Message = { role: "user" | "assistant"; text: string; isError?: boolean };

export function ChatMessage({ message }: { message: Message }) {
  const isUser = message.role === "user";
  const look = isUser
    ? "bg-brand text-white"
    : message.isError
      ? "bg-red-50 text-red-700"
      : "border border-line bg-white";

  return (
    <li className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm ${look}`}>
        {message.text}
      </div>
    </li>
  );
}
