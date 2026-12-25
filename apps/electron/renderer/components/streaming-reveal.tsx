import { ChatMarkdownRenderer } from "@/components/chat-markdown-renderer";
import type { CitationData } from "@/components/chat-markdown-renderer";

function splitTail(text: string) {
  const match = text.match(/^([\s\S]*?)(\S+)(\s*)$/);
  if (!match) return null;
  const fences = match[1].match(/```/g)?.length ?? 0;
  if (fences % 2 === 1) return null;
  return { head: match[1], word: match[2], space: match[3] };
}

export function StreamingReveal({
  content,
  size = "md",
  documentCitations,
}: {
  content: string;
  size?: "sm" | "md";
  documentCitations?: CitationData[];
}) {
  const markdown = /[*_`#\[\]|]/.test(content) || content.includes("\n");
  const tail = markdown ? null : splitTail(content);
  if (!tail) {
    return (
      <ChatMarkdownRenderer
        content={content}
        size={size}
        isAnimating
        documentCitations={documentCitations}
      />
    );
  }

  return (
    <p
      className={
        size === "sm"
          ? "stream-reveal my-1 text-sm leading-relaxed text-foreground/90"
          : "stream-reveal my-3 leading-relaxed text-foreground/90"
      }
    >
      {tail.head}
      <span className="stream-word">
        {tail.word}
        {tail.space}
      </span>
    </p>
  );
}
