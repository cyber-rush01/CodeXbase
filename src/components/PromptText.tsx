interface PromptTextProps {
  text: string;
  className?: string;
}

export function PromptText({ text, className = '' }: PromptTextProps) {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <p className={className}>
      {parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
          return (
            <code
              key={idx}
              className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.875em] font-medium text-zinc-950 dark:border dark:border-[#3F5859]/55 dark:bg-[#111A1C] dark:text-[#F4F7F7]"
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </p>
  );
}
