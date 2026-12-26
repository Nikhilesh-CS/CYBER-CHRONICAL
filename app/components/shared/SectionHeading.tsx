"use client";

import { ArrowRight } from "lucide-react";

export function SectionHeading({ kicker, title, action, onAction }: {
  kicker?: string;
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="section-heading">
      <div>
        {kicker && (
          <span className="showroom-eyebrow">
            <i aria-hidden="true" />
            {kicker}
          </span>
        )}
        <h2>{title}</h2>
      </div>
      {action && (
        <button type="button" className="section-action-link" onClick={onAction}>
          {action}
          <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
