export default function ChatMessage({ role, content, sources }) {
  const mine = role === 'user';

  return (
    <div
      className={`max-w-[88%] rounded-[14px] px-[13px] py-2.5 text-sm leading-relaxed md:max-w-[75%] ${
        mine
          ? 'self-end rounded-br bg-primary text-primary-foreground'
          : 'self-start rounded-bl border border-border bg-card'
      }`}
    >
      <p className="whitespace-pre-wrap break-words">{content}</p>
      {sources?.length > 0 && (
        <p className="mt-2 border-t border-dashed border-border pt-2 text-xs text-muted-foreground">
          Sumber: {sources.map((s) => s.title).join(', ')}
        </p>
      )}
    </div>
  );
}