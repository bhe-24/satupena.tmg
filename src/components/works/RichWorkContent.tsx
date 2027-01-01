"use client";

import * as React from "react";
import { sanitizeWorkHtml } from "@/lib/works/richText";
import { cn } from "@/lib/utils";

interface RichWorkContentProps {
  content: string;
  className?: string;
}

export function RichWorkContent({ content, className }: RichWorkContentProps) {
  const safeHtml = React.useMemo(() => sanitizeWorkHtml(content), [content]);

  if (!safeHtml) {
    return (
      <div className={cn("reading-prose text-ink-muted italic", className)}>
        Belum ada isi tulisan.
      </div>
    );
  }

  return (
    <div
      className={cn(
        "reading-prose break-words [&_b]:font-bold [&_div]:mb-3 [&_em]:italic [&_i]:italic [&_p]:mb-4 [&_p:last-child]:mb-0 [&_strong]:font-bold",
        className
      )}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
