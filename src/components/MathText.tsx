/**
 * Renders a string that mixes plain text with LaTeX formulas.
 *
 * Delimiters (standard LaTeX convention):
 *   $...$    -> inline formula, e.g. "Найдите $\sqrt{15 - 2x}$"
 *   $$...$$  -> block/display formula, on its own centered line
 *
 * Everything outside $ / $$ is rendered as plain text with line breaks preserved,
 * so existing tasks (written with unicode symbols like √, ², ^) keep working
 * exactly as before — this only activates for text that actually contains $.
 *
 * Install: npm install katex
 *          npm install -D @types/katex
 * And add once, in src/main.tsx:  import 'katex/dist/katex.min.css';
 */
import React, { useMemo } from "react";
import katex from "katex";

type Segment =
  | { type: "text"; value: string }
  | { type: "inline"; value: string }
  | { type: "block"; value: string };

function parseInline(text: string): Segment[] {
  const result: Segment[] = [];
  // Inline math never spans a newline — keeps "$5 per item, next line$" from
  // accidentally being read as one formula.
  const inlineRegex = /\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = inlineRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push({ type: "text", value: text.slice(lastIndex, match.index) });
    }
    result.push({ type: "inline", value: match[1] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    result.push({ type: "text", value: text.slice(lastIndex) });
  }
  return result;
}

function parseSegments(text: string): Segment[] {
  const result: Segment[] = [];
  const blockRegex = /\$\$([\s\S]+?)\$\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      result.push(...parseInline(text.slice(lastIndex, match.index)));
    }
    result.push({ type: "block", value: match[1] });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    result.push(...parseInline(text.slice(lastIndex)));
  }
  return result;
}

function renderKatex(tex: string, displayMode: boolean): string {
  try {
    return katex.renderToString(tex, {
      throwOnError: false, // broken LaTeX shows in red inline instead of crashing the page
      displayMode,
      strict: "ignore",
    });
  } catch {
    return tex; // last-resort fallback: show the raw source instead of a blank space
  }
}

interface MathTextProps {
  text?: string;
  className?: string;
  as?: "span" | "div" | "p";
}

export const MathText: React.FC<MathTextProps> = ({ text, className, as = "div" }) => {
  const segments = useMemo(() => (text ? parseSegments(text) : []), [text]);
  const Tag = as as any;

  if (!text) return null;

  return (
    <Tag className={className} style={{ whiteSpace: "pre-wrap" }}>
      {segments.map((seg, i) => {
        if (seg.type === "block") {
          return (
            <span
              key={i}
              style={{ display: "block", textAlign: "center", margin: "0.75em 0" }}
              dangerouslySetInnerHTML={{ __html: renderKatex(seg.value, true) }}
            />
          );
        }
        if (seg.type === "inline") {
          return (
            <span key={i} dangerouslySetInnerHTML={{ __html: renderKatex(seg.value, false) }} />
          );
        }
        return <React.Fragment key={i}>{seg.value}</React.Fragment>;
      })}
    </Tag>
  );
};
