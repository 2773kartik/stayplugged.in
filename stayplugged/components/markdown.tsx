import ReactMarkdown from "react-markdown";

/** Renders article Markdown. Raw HTML is shown as text, never rendered, so articles cannot inject scripts. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="article-body">
      <ReactMarkdown>{children}</ReactMarkdown>
    </div>
  );
}
