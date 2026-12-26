"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { motion } from "motion/react";
import type { CSSProperties } from "react";
import * as React from "react";
import type { RealIntelligenceItem } from "../../../lib/news";
import { plainTitle, computeDomain, computeIntelligenceType, DOMAIN_COLORS } from "../../../lib/editorial";
import { beginnerExplanation } from "../../../lib/explanations";
import { reviewedHttpsUrl } from "../../../lib/urls";
import { StoryMeta } from "../shared/StoryMeta";
import { StoryImage, type ImageVariant } from "../shared/StoryImage";
import { SeverityGauge } from "../shared/SeverityGauge";
import { ShareButton } from "../shared/ShareButton";
import { storyShareUrl } from "../../../lib/story-links";
import { matchingProducts } from "../../../lib/watchlist";
import { WatchlistContext } from "../shared/WatchlistContext";

export type CardVariant = "lead" | "feature" | "standard" | "compact" | "alert" | "text-only";

export function NewsCard({
  item,
  variant,
  saved,
  isRead = false,
  onOpen,
  onSave,
}: {
  item: RealIntelligenceItem;
  variant?: CardVariant;
  saved: boolean;
  isRead?: boolean;
  onOpen: () => void;
  onSave: () => void;
}) {
  const touchStart = React.useRef<number | null>(null);
  const [imageFailed, setImageFailed] = React.useState(false);
  const domain = computeDomain(item);
  const intelType = computeIntelligenceType(item);
  const cyber = item.metadata.type === "cyber" ? item.metadata : undefined;
  const knownExploitation = cyber?.vulnerabilities?.find(({ kev }) => Boolean(kev));
  const products = matchingProducts(item, React.useContext(WatchlistContext));
  const hasImage = Boolean(reviewedHttpsUrl(item.imageUrl)?.href) && !imageFailed;

  let finalVariant: CardVariant = variant ?? "standard";

  if (!variant) {
    const isHighSeverity =
      item.metadata?.type === "cyber" &&
      (item.metadata.severity === "Critical" || item.metadata.severity === "High");
    const isOfficial = intelType === "Official Advisory";

    if (isOfficial || isHighSeverity) {
      finalVariant = "alert";
    } else if (!hasImage) {
      finalVariant = "text-only";
    }
  }

  const showImage = finalVariant !== "text-only" && finalVariant !== "alert" && hasImage;
  const showSummary = finalVariant !== "compact" || !showImage;
  const explanation = beginnerExplanation(item);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.4, 0, 0.2, 1] }}
      className={`news-card news-card-${finalVariant}${!showImage ? " news-card-no-image" : ""}${saved ? " story-saved" : ""}${isRead ? " is-read" : ""}`}
      style={{ "--domain-color": DOMAIN_COLORS[domain] } as CSSProperties}
      onTouchStart={(event) => { touchStart.current = event.touches[0]?.clientX ?? null; }}
      onTouchEnd={(event) => { if (touchStart.current !== null && event.changedTouches[0].clientX - touchStart.current > 90) onSave(); touchStart.current = null; }}
    >
      <button className="card-hitbox" onClick={onOpen} aria-label={`Read ${plainTitle(item)}`} />

      {showImage && (
        <StoryImage
          src={item.imageUrl}
          alt={plainTitle(item)}
          variant={finalVariant as ImageVariant}
          onFallback={() => setImageFailed(true)}
        />
      )}

      <div className="card-copy">
        <div className="card-kicker">
          <div className="category-chips">
            <span className="category-chip">{intelType}</span>
            {cyber && <SeverityGauge severity={cyber.severity} />}
            {knownExploitation && <span className="kev-label" title={knownExploitation.id}>Actively exploited · {knownExploitation.id}</span>}
            {products.length > 0 && <span className="watchlist-label">My stack · {products.join(", ")}</span>}
          </div>
          <div className="card-actions">
            <button className="save-story" onClick={onSave} aria-pressed={saved} aria-label={saved ? "Remove saved story" : "Save story"}>
              {saved ? <BookmarkCheck size={16} strokeWidth={1.8} /> : <Bookmark size={16} strokeWidth={1.8} />}
            </button>
            <ShareButton title={plainTitle(item)} text={explanation} url={storyShareUrl(item)} />
          </div>
        </div>
        <h3>{plainTitle(item)}</h3>
        {showSummary && finalVariant !== "alert" && <p>{explanation}</p>}
        {finalVariant === "alert" && <p className="alert-desc">{explanation}</p>}
        <StoryMeta item={item} />
      </div>
    </motion.article>
  );
}
