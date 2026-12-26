"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowLeft, ArrowRight, Bookmark, BookmarkCheck, BookOpen,
  Check, ExternalLink, GraduationCap, Layers, RotateCcw,
  Search, ShieldAlert, ShieldCheck, Radar,
} from "lucide-react";
import { motion } from "motion/react";
import type { RealIntelligenceItem, RealIntelligenceResponse } from "../../../lib/models";
import type { AppTab, SettingsPage } from "../../../lib/navigation";
import {
  computeDomain, computeIntelligenceType, formatDate,
  plainTitle, relativeTime, verificationLabel, type Domain,
} from "../../../lib/editorial";
import { beginnerExplanation } from "../../../lib/explanations";
import { ACADEMY_LESSONS } from "../../../lib/courses/curriculum";
import { CREATOR_LINKS, PROJECT } from "../../../lib/project";
import { isSavedStory } from "../../../lib/reader";
import { reviewedHttpsUrl } from "../../../lib/urls";
import { NewsCard } from "../cards/NewsCard";
import { SectionHeading } from "../shared/SectionHeading";
import { StoryImage } from "../shared/StoryImage";
import { SeverityGauge } from "../shared/SeverityGauge";
import { CircularGallery, type CircularGalleryItem } from "../shared/CircularGallery";
import { EMPTY_FILTERS, StoryFilters, type FeedFilters } from "./StoryFilters";

type Item = RealIntelligenceItem;
type SelectionId = "threats" | "briefing" | "academy";

type Props = {
  data: RealIntelligenceResponse;
  theme: "light" | "dark";
  edition: "cyber" | "general";
  editionItems: Item[];
  activeDomain: Domain | "Latest";
  visibleDomains: Domain[];
  query: string;
  filters: FeedFilters;
  isScopedView: boolean;
  isRefreshing: boolean;
  filteredCount: number;
  stateOnly: boolean;
  followedState: string | null;
  followedStateStoryCount: number;
  stateFilterAvailable: boolean;
  personalized: boolean;
  currentLessonTitle?: string;
  saved: string[];
  readStories: string[];
  visibleStoryCount: number;
  hero: Item | null;
  activeBreakingStory: Item | null;
  briefingStories: Item[];
  remainingFilteredStories: Item[];
  sections: { activeThreats: Item[]; threatIntel: Item[]; breaches: Item[]; aiTech: Item[]; globalIntel: Item[]; india: Item[]; enterprise: Item[]; latestFeed: Item[] };
  markAsRead: (item: Item) => void;
  toggleSaved: (id: string) => void;
  handleTabChange: (tab: AppTab) => void;
  handleDomainChange: (domain: Domain | "Latest") => void;
  handleSettingsPageChange: (page: SettingsPage) => void;
  domainCount: (domain: Domain) => number;
  setFilters: (value: FeedFilters) => void;
  onShowMore: () => void;
  setStateOnly: (value: boolean) => void;
  onClearQuery: () => void;
  onRefresh: () => void;
};

export function HomeScreen({
  data, theme, edition, editionItems, activeDomain, visibleDomains, query, filters, isScopedView, isRefreshing, filteredCount,
  stateOnly, followedState, followedStateStoryCount, stateFilterAvailable, personalized, currentLessonTitle, saved, readStories,
  visibleStoryCount, hero, activeBreakingStory, briefingStories, remainingFilteredStories, sections, markAsRead, toggleSaved,
  handleTabChange, handleDomainChange, handleSettingsPageChange, domainCount, setFilters, onShowMore, setStateOnly, onClearQuery, onRefresh,
}: Props) {
  const { activeThreats, threatIntel, breaches, aiTech, globalIntel, india, enterprise, latestFeed } = sections;
  const hasFilters = Object.values(filters).some(Boolean);
  const [activeArcIndex, setActiveArcIndex] = useState(0);
  const [arcStep, setArcStep] = useState<{ dir: -1 | 1; seq: number } | null>(null);
  const [arcResetSeq, setArcResetSeq] = useState(0);
  const [selectedModel, setSelectedModel] = useState<SelectionId>("briefing");
  const [failedHeroId, setFailedHeroId] = useState<string | null>(null);
  const philosophyRef = useRef<HTMLElement>(null);

  const isCorsFriendlyPhoto = (url?: string | null) =>
    Boolean(url && /(?:googleusercontent\.com|bleepstatic\.com)/i.test(url));

  const arcStories = useMemo(() => {
    const sourcePool = isScopedView
      ? [hero, ...briefingStories, ...remainingFilteredStories].filter((item): item is Item => Boolean(item))
      : [...activeThreats, ...threatIntel, ...globalIntel, ...latestFeed];
    const seen = new Set<string>();
    const withPhotos: Item[] = [];
    const fallback: Item[] = [];
    for (const candidate of sourcePool) {
      if (seen.has(candidate.id)) continue;
      seen.add(candidate.id);
      if (isCorsFriendlyPhoto(candidate.imageUrl)) withPhotos.push(candidate);
      else fallback.push(candidate);
    }
    return [...withPhotos, ...fallback].slice(0, 8);
  }, [activeThreats, briefingStories, globalIntel, hero, isScopedView, latestFeed, remainingFilteredStories, threatIntel]);

  const arcItems: CircularGalleryItem[] = useMemo(
    () =>
      arcStories.map((story) => ({
        id: story.id,
        image: story.imageUrl,
        text: plainTitle(story),
        description: beginnerExplanation(story),
        subtitle: story.primaryPublisher,
        badge: computeIntelligenceType(story),
      })),
    [arcStories],
  );

  const safeArcIndex = arcStories.length ? Math.min(activeArcIndex, arcStories.length - 1) : 0;
  const activeArcStory = arcStories[safeArcIndex] ?? null;

  const photoStories = useMemo(() => {
    const seen = new Set<string>();
    const pool = [...threatIntel, ...breaches, ...aiTech, ...globalIntel, ...latestFeed];
    return pool.filter((item) => {
      if (!reviewedHttpsUrl(item.imageUrl) || seen.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [aiTech, breaches, globalIntel, latestFeed, threatIntel]);

  const heroCyber = hero?.metadata.type === "cyber" ? hero.metadata : undefined;
  const heroSaved = hero ? isSavedStory(hero, saved) : false;
  const currentSources = data.sources.filter((source) => source.status === "current").length;

  const models: {
    id: SelectionId;
    name: string;
    metric: string;
    description: string;
    keyTrait: string;
    cta: string;
    image?: string | null;
    icon: typeof ShieldAlert;
    onOpen: () => void;
  }[] = [
    {
      id: "threats",
      name: "Threat Desk",
      metric: `${activeThreats.length} Active`,
      description: "Official CERT-In advisories, critical vulnerabilities, and actively exploited flaws prioritized without hype.",
      keyTrait: "Severity & KEV verified",
      cta: "Open Threat Desk",
      image: photoStories[0]?.imageUrl ?? null,
      icon: ShieldAlert,
      onOpen: () => handleTabChange("alerts"),
    },
    {
      id: "briefing",
      name: "Daily Briefing",
      metric: `${editionItems.length} Reports`,
      description: "The flagship source-linked edition translating complex cyber incidents into calm, plain-language insight.",
      keyTrait: "Plain-language mode",
      cta: "Read Lead Briefing",
      image: photoStories[1]?.imageUrl ?? hero?.imageUrl ?? null,
      icon: Layers,
      onOpen: () => { if (hero) markAsRead(hero); },
    },
    {
      id: "academy",
      name: "Academy Path",
      metric: `${ACADEMY_LESSONS.length} Lessons`,
      description: "Interactive defensive walkthroughs connecting real headlines to foundational security concepts.",
      keyTrait: currentLessonTitle ? `Resume: ${currentLessonTitle}` : "Self-paced & offline",
      cta: "Open Cyber Academy",
      image: photoStories[2]?.imageUrl ?? null,
      icon: GraduationCap,
      onOpen: () => handleTabChange("learn"),
    },
  ];

  const activeSelection = models.find((model) => model.id === selectedModel) ?? models[1];

  const walkthroughSteps = [
    {
      title: "Monitor",
      subtitle: "Verified signals, zero noise",
      image: photoStories[3]?.imageUrl ?? photoStories[0]?.imageUrl ?? null,
      icon: Radar,
      points: [
        "Aggregates official advisories and independent reporting",
        "Flags actively exploited vulnerabilities with CISA KEV",
        "Labels single-source stories as developing",
      ],
    },
    {
      title: "Understand",
      subtitle: "Built for calm comprehension",
      image: photoStories[4]?.imageUrl ?? photoStories[1]?.imageUrl ?? null,
      icon: BookOpen,
      points: [
        "Toggle between Beginner and Technical summaries",
        "Inline jargon decoder linked straight to glossary entries",
        "Explains who is affected and what actually matters",
      ],
    },
    {
      title: "Defend",
      subtitle: "Practical next steps first",
      image: photoStories[5]?.imageUrl ?? photoStories[2]?.imageUrl ?? null,
      icon: ShieldCheck,
      points: [
        "Highlights products matching your personal stack",
        "Links directly to original publisher evidence",
        "Works offline with local bookmarking and backups",
      ],
    },
  ];

  const staggerTiles = photoStories.slice(0, 4);
  const stepArc = (dir: -1 | 1) => setArcStep((current) => ({ dir, seq: (current?.seq ?? 0) + 1 }));

  return (
    <main className="news-home">
      <div className="showroom-container showroom-controls">
        <p className="edition-intro">Free, source-linked news. Saved stories and preferences stay on this device.</p>
        {currentLessonTitle && (
          <aside className="academy-continue">
            <strong>Continue in Cyber Academy</strong>
            <button onClick={() => handleTabChange("learn")}>{currentLessonTitle}</button>
          </aside>
        )}
      </div>

      <div className="showroom-container">
        <StoryFilters value={filters} onChange={setFilters}
          sources={data.sources.filter((source) => editionItems.some((item) => item.sourceId === source.id || item.evidence.some((entry) => entry.sourceId === source.id)))}
          categories={[...new Set(editionItems.flatMap((item) => item.categories))].sort()} cyber={edition === "cyber"} />

        {personalized && (
          <motion.div className="interest-strip" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
            <span>For You</span>
            <p>Stories are balanced using your reading and saved-story interests. Critical alerts always keep editorial priority.</p>
          </motion.div>
        )}

        {(query || hasFilters || activeDomain !== "Latest") && (
          <div className="results-banner">
            <div>
              <span className="showroom-eyebrow"><i aria-hidden="true" />Viewing</span>
              <h2>{query ? `Search: "${query}"` : stateOnly && followedState ? followedState : activeDomain}</h2>
            </div>
            <b>{filteredCount} stories</b>
          </div>
        )}

        {activeDomain === "India" && followedState && (
          stateFilterAvailable ? (
            <div className="state-filter-rail" role="toolbar" aria-label="India coverage">
              <button className={!stateOnly ? "active" : ""} aria-pressed={!stateOnly} onClick={() => setStateOnly(false)}>All India</button>
              <button className={stateOnly ? "active" : ""} aria-pressed={stateOnly} onClick={() => setStateOnly(true)}>{followedState} ({followedStateStoryCount})</button>
            </div>
          ) : (
            <div className="regional-coverage-notice" role="status">
              <strong>{followedState} coverage</strong>
              <span>Regional news coming soon. We’ll show the state filter automatically when enough verified stories are available.</span>
            </div>
          )
        )}
      </div>

      {hero ? (
        <>
          {/* 1. Product Theater (Hero) */}
          <section className="product-theater fade-in-up" aria-label="Lead story theater">
            <div className="theater-glow" aria-hidden="true" />
            <div className="showroom-container theater-inner">
              <span className="theater-kicker">
                {activeBreakingStory ? "Breaking intelligence" : `${currentSources}/${data.sources.length} sources reporting`}
              </span>
              <h1>
                {activeDomain === "Latest" && !query
                  ? edition === "cyber"
                    ? "Trusted Cybersecurity News. Simplified."
                    : "Calm, Source-Linked World Reporting."
                  : plainTitle(hero)}
              </h1>
              <p className="theater-subtext">
                {activeDomain === "Latest" && !query
                  ? beginnerExplanation(hero)
                  : `Reported by ${hero.primaryPublisher} · ${beginnerExplanation(hero)}`}
              </p>

              <div className="theater-actions">
                <button type="button" className="theater-primary-btn" onClick={() => markAsRead(hero)}>
                  Read Lead Briefing
                </button>
                <a href="#compare" className="theater-compare-link">
                  Compare editions
                  <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
                </a>
                <button
                  type="button"
                  className={`theater-save-link${heroSaved ? " is-saved" : ""}`}
                  onClick={() => toggleSaved(hero.id)}
                  aria-pressed={heroSaved}
                >
                  {heroSaved ? <BookmarkCheck size={16} strokeWidth={1.8} /> : <Bookmark size={16} strokeWidth={1.8} />}
                  <span>{heroSaved ? "Saved" : "Save"}</span>
                </button>
              </div>

              <div
                className={`theater-media-frame${reviewedHttpsUrl(hero.imageUrl) && failedHeroId !== hero.id ? "" : " theater-media-editorial"}`}
                onClick={() => markAsRead(hero)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); markAsRead(hero); } }}
                aria-label={`Open lead story: ${plainTitle(hero)}`}
              >
                {reviewedHttpsUrl(hero.imageUrl) && failedHeroId !== hero.id ? (
                  <StoryImage
                    key={hero.id}
                    src={hero.imageUrl}
                    alt={plainTitle(hero)}
                    variant="lead"
                    onFallback={() => setFailedHeroId(hero.id)}
                  />
                ) : (
                  <div className="theater-editorial-panel">
                    <div className="theater-editorial-copy">
                      <span className="theater-editorial-kicker">
                        {computeIntelligenceType(hero)} · {computeDomain(hero)}
                      </span>
                      <h2>{plainTitle(hero)}</h2>
                      <p>{beginnerExplanation(hero)}</p>
                    </div>
                  </div>
                )}
                <div className="material-badge">
                  <span className="material-badge-label">
                    {activeBreakingStory ? "ACTIVE ALERT" : "SOURCE VERIFICATION"}
                  </span>
                  <strong className="material-badge-text">
                    {hero.primaryPublisher} · {verificationLabel(hero)}
                  </strong>
                  {heroCyber && (
                    <div className="material-badge-meta">
                      <SeverityGauge severity={heroCyber.severity} />
                      <span>{relativeTime(hero.publishedAt)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 2. WebGL Circular Scroll Gallery */}
          {!query.trim() && arcItems.length >= 3 && (
            <section className="showroom-gallery-section fade-in-up" aria-label="Interactive WebGL intelligence gallery">
              <div className="showroom-container">
                <div className="showroom-gallery-head">
                  <div>
                    <span className="showroom-eyebrow"><i aria-hidden="true" />Interactive Gallery</span>
                    <h2>Browse the Briefing Arc</h2>
                  </div>
                  <div className="gallery-arrow-group" role="group" aria-label="Circular gallery controls">
                    <button type="button" className="gallery-arrow-btn" onClick={() => stepArc(-1)} aria-label="Previous briefing">
                      <ArrowLeft size={18} strokeWidth={1.8} />
                    </button>
                    <button type="button" className="gallery-arrow-btn" onClick={() => stepArc(1)} aria-label="Next briefing">
                      <ArrowRight size={18} strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                <div className="showroom-gallery-stage">
                  <CircularGallery
                    items={arcItems}
                    bend={3.5}
                    textColor={theme === "dark" ? "#FAF7F5" : "#1C1917"}
                    borderRadius={0.08}
                    scrollSpeed={2.5}
                    scrollEase={0.03}
                    stepRequest={arcStep}
                    resetSeq={arcResetSeq}
                    onActiveChange={setActiveArcIndex}
                    onSelect={(item) => {
                      const match = arcStories.find((story) => story.id === item.id);
                      if (match) markAsRead(match);
                    }}
                  />
                  <button
                    type="button"
                    className="gallery-reset-btn"
                    onClick={() => setArcResetSeq((n) => n + 1)}
                  >
                    <RotateCcw size={13} strokeWidth={2} aria-hidden="true" />
                    Reset Animation
                  </button>
                </div>

                {activeArcStory && (
                  <div className="showroom-gallery-caption">
                    <div>
                      <span className="gallery-caption-meta">
                        {String(safeArcIndex + 1).padStart(2, "0")} / {String(arcStories.length).padStart(2, "0")} · {activeArcStory.primaryPublisher}
                      </span>
                      <strong>{plainTitle(activeArcStory)}</strong>
                    </div>
                    <button type="button" className="section-action-link" onClick={() => markAsRead(activeArcStory)}>
                      Open briefing
                      <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* 3. Interactive Model Selection (3-Card Grid) */}
          {!isScopedView && (
            <section className="model-selection-section fade-in-up" aria-label="Select intelligence mode">
              <div className="showroom-container">
                <SectionHeading kicker="Choose your desk" title="Tailored Ways to Read" />
                <div className="model-grid">
                  {models.map((model) => {
                    const Icon = model.icon;
                    const isSelected = selectedModel === model.id;
                    const safeImg = reviewedHttpsUrl(model.image)?.href;
                    return (
                      <article
                        key={model.id}
                        className={`model-card${isSelected ? " model-active" : ""}`}
                        onClick={() => setSelectedModel(model.id)}
                      >
                        <button
                          type="button"
                          className="model-select-hitbox"
                          aria-pressed={isSelected}
                          aria-label={`Select ${model.name}`}
                          onClick={() => setSelectedModel(model.id)}
                        />
                        <div className="model-media">
                          {safeImg ? (
                            <motion.img src={safeImg} alt={model.name} loading="lazy" />
                          ) : (
                            <div className="model-media-placeholder">
                              <Icon size={36} strokeWidth={1.5} aria-hidden="true" />
                            </div>
                          )}
                        </div>
                        <div className="model-row">
                          <h3>{model.name}</h3>
                          <span>{model.metric}</span>
                        </div>
                        <p>{model.description}</p>
                        <div className="model-footer">
                          <span className="model-trait">
                            <Icon size={16} strokeWidth={1.8} aria-hidden="true" />
                            <span>{model.keyTrait}</span>
                          </span>
                          <button
                            type="button"
                            className="model-open-link"
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedModel(model.id);
                              model.onOpen();
                            }}
                          >
                            Open
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>
          )}

          {/* 4. Top Assessments */}
          <section className="showroom-section fade-in-up" aria-label="Top Assessments">
            <div className="showroom-container">
              <SectionHeading kicker="Intelligence Briefing" title="Top Assessments" />
              <div className="four-card-grid">
                {briefingStories.map((item) => (
                  <NewsCard
                    key={item.id}
                    item={item}
                    variant="compact"
                    saved={isSavedStory(item, saved)}
                    isRead={readStories.includes(item.id)}
                    onOpen={() => markAsRead(item)}
                    onSave={() => toggleSaved(item.id)}
                  />
                ))}
              </div>
            </div>
          </section>
        </>
      ) : data.items.length === 0 && isRefreshing ? (
        <section className="showroom-container edition-skeleton" aria-busy="true" aria-label="Loading the news edition"><span /><span /><span /></section>
      ) : (
        <section className="showroom-container search-empty-state" aria-live="polite">
          <Search size={28} strokeWidth={1.6} />
          <h2>{data.items.length ? "No stories match this view" : "This edition is unavailable"}</h2>
          <p>{query
            ? "Try fewer words, check the spelling, or search all sections. Search matches headlines, summaries, categories, publishers, and advisory details."
            : data.items.length ? "Try widening your filters or news preferences." : data.notice}</p>
          <button className="primary-button" onClick={() => !data.items.length ? onRefresh() : query ? onClearQuery() : hasFilters ? setFilters(EMPTY_FILTERS) : handleSettingsPageChange("preferences")}>{!data.items.length ? "Retry edition" : query ? "Clear search" : hasFilters ? "Reset filters" : "Review preferences"}</button>
        </section>
      )}

      {isScopedView && remainingFilteredStories.length > 0 && (
        <section className="showroom-section scoped-results fade-in-up" aria-label="More matching stories">
          <div className="showroom-container">
            <SectionHeading kicker="More results" title="All Matching Stories" />
            <div className="four-card-grid">
              {remainingFilteredStories.slice(0, visibleStoryCount).map((item) => (
                <NewsCard key={item.id} item={item} variant="standard" saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
              ))}
            </div>
            {remainingFilteredStories.length > visibleStoryCount && (
              <div className="scoped-more-wrap">
                <button className="primary-button" onClick={onShowMore}>Show more stories</button>
              </div>
            )}
          </div>
        </section>
      )}

      {!isScopedView && (
        <>
          {/* 5. Editorial Philosophy (Split + Staggered Grayscale-to-Color Grid) */}
          <section className="philosophy-section fade-in-up" id="standards" ref={philosophyRef}>
            <div className="showroom-container philosophy-grid">
              <div className="philosophy-copy">
                <span className="showroom-eyebrow"><i aria-hidden="true" />Editorial Philosophy</span>
                <h2>Trust is the story.</h2>
                <p>Cyber Chronicle separates confirmed facts from developing reports, shows the evidence behind every article, and never assigns risk or severity without source support.</p>
                <p>Every update passes through automated verification pipelines with transparent attribution—built for students, engineers, and everyday readers who value clarity over alarmism.</p>
                <div className="standards-list">
                  <span><Check size={15} strokeWidth={2} />Original explanations</span>
                  <span><Check size={15} strokeWidth={2} />Transparent sources</span>
                  <span><Check size={15} strokeWidth={2} />No invented facts</span>
                  <span><Check size={15} strokeWidth={2} />Plain-language reporting</span>
                </div>
                <div className="creator-signature">
                  <span>BUILT BY</span>
                  <div><strong>{PROJECT.creator.name}</strong><small>{PROJECT.creator.role} · {PROJECT.name}</small></div>
                  <nav className="creator-links" aria-label="Creator profiles">
                    {CREATOR_LINKS.map((link) => (
                      <a key={link.key} href={link.href} target="_blank" rel="noopener noreferrer">
                        {link.label}
                        <ExternalLink size={12} strokeWidth={1.8} aria-hidden="true" />
                      </a>
                    ))}
                  </nav>
                </div>
              </div>

              <div className="philosophy-gallery" aria-label="Featured report imagery">
                {staggerTiles.map((story, idx) => {
                  const src = reviewedHttpsUrl(story.imageUrl)?.href;
                  if (!src) return null;
                  return (
                    <button
                      key={story.id}
                      type="button"
                      className={`philosophy-tile tile-${idx}`}
                      onClick={() => markAsRead(story)}
                      aria-label={`Read ${plainTitle(story)}`}
                    >
                      <motion.img src={src} alt={plainTitle(story)} loading="lazy" />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* 6. Core Newsroom Desks */}
          <section className="showroom-section fade-in-up" id="alerts">
            <div className="showroom-container">
              <SectionHeading kicker="Need to know" title="Active Threats & Advisories" action="View all alerts" onAction={() => handleTabChange("alerts")} />
              <div className="alert-news-grid">
                {activeThreats.map((item) => (
                  <NewsCard key={item.id} item={item} variant="alert" saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onOpen={() => markAsRead(item)} onSave={() => toggleSaved(item.id)} />
                ))}
              </div>
            </div>
          </section>

          <section className="showroom-section fade-in-up">
            <div className="showroom-container">
              <SectionHeading kicker="Analysis & Campaigns" title="Threat Intelligence" action="Filter by type" onAction={() => handleTabChange("intelligence")} />
              <div className="four-card-grid">
                {threatIntel.map((item, index) => (
                  <NewsCard key={item.id} item={item} variant={index === 0 ? "feature" : "standard"} saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
                ))}
              </div>
            </div>
          </section>

          {/* 7. Feature Walkthrough (Full-Width #1C1917 Dark Band) */}
          <section className="walkthrough-band fade-in-up" aria-label="How Cyber Chronicle works">
            <div className="showroom-container">
              <div className="walkthrough-header">
                <span className="showroom-eyebrow eyebrow-light"><i aria-hidden="true" />Workflow</span>
                <h2>Calm intelligence for every stage.</h2>
              </div>
              <div className="walkthrough-grid">
                {walkthroughSteps.map((step) => {
                  const Icon = step.icon;
                  const src = reviewedHttpsUrl(step.image)?.href;
                  return (
                    <article className="walkthrough-card" key={step.title}>
                      <div className="walkthrough-media">
                        {src && <motion.img src={src} alt="" aria-hidden="true" loading="lazy" />}
                        <span className="walkthrough-icon" aria-hidden="true"><Icon size={26} strokeWidth={1.6} /></span>
                      </div>
                      <h3>{step.title}</h3>
                      <p className="walkthrough-sub">{step.subtitle}</p>
                      <ul>
                        {step.points.map((point) => (
                          <li key={point}><Check size={15} strokeWidth={2.2} aria-hidden="true" /><span>{point}</span></li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="showroom-section fade-in-up">
            <div className="showroom-container split-news">
              <div>
                <SectionHeading kicker="Your information" title="Breaches & Incidents" />
                <div className="stacked-news">
                  {breaches.map((item) => (
                    <NewsCard key={item.id} item={item} variant="compact" saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
                  ))}
                </div>
              </div>
              <div>
                <SectionHeading kicker="The future" title="AI & Emerging Technology" />
                <div className="stacked-news">
                  {aiTech.map((item) => (
                    <NewsCard key={item.id} item={item} variant="compact" saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="showroom-section fade-in-up">
            <div className="showroom-container">
              <SectionHeading kicker="Across the internet" title="Global Intelligence" />
              <div className="four-card-grid">
                {globalIntel.map((item, index) => (
                  <NewsCard key={item.id} item={item} variant={index === 0 ? "feature" : "standard"} saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
                ))}
              </div>
            </div>
          </section>

          <section className="showroom-section fade-in-up">
            <div className="showroom-container split-news">
              <div>
                <SectionHeading kicker="National" title="India Intelligence" />
                <div className="stacked-news">
                  {india.map((item) => (
                    <NewsCard key={item.id} item={item} variant="compact" saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
                  ))}
                </div>
              </div>
              <div>
                <SectionHeading kicker="Business" title="Enterprise & Industry" />
                <div className="stacked-news">
                  {enterprise.map((item) => (
                    <NewsCard key={item.id} item={item} variant="compact" saved={isSavedStory(item, saved)} isRead={readStories.includes(item.id)} onSave={() => toggleSaved(item.id)} onOpen={() => markAsRead(item)} />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 8. Latest Feed */}
          <section className="showroom-section fade-in-up">
            <div className="showroom-container">
              <div className="daily-briefing">
                <div className="briefing-intro">
                  <span className="showroom-eyebrow"><i aria-hidden="true" />Raw Feed</span>
                  <h2>Latest Feed</h2>
                  <p>The chronological stream of all reported events.</p>
                  <small>{formatDate(data.generatedAt, true)} IST</small>
                </div>
                <ol>
                  {latestFeed.map((item, index) => (
                    <li key={item.id}>
                      <button onClick={() => markAsRead(item)}>
                        <b>{String(index + 1).padStart(2, "0")}</b>
                        <span>{computeDomain(item)}</span>
                        <strong>{plainTitle(item)}</strong>
                        <ArrowRight size={15} strokeWidth={1.8} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          </section>

          {/* 9. Specification / Edition Comparison Table */}
          <section className="showroom-section fade-in-up" id="compare" aria-label="Compare Cyber Chronicle editions">
            <div className="showroom-container">
              <SectionHeading kicker="Specifications" title="Compare Desks" />
              <div className="spec-table-wrap">
                <table className="spec-table">
                  <thead>
                    <tr>
                      <th scope="col">Capability</th>
                      <th scope="col">Threat Desk</th>
                      <th scope="col" className="spec-featured">Daily Briefing</th>
                      <th scope="col">Academy Path</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Primary focus</td>
                      <td>Critical alerts</td>
                      <td className="spec-featured">Verified news &amp; explainers</td>
                      <td>Guided security concepts</td>
                    </tr>
                    <tr>
                      <td>Evidence &amp; source links</td>
                      <td>Official advisories</td>
                      <td className="spec-featured">Every story linked</td>
                      <td>Paired with live news</td>
                    </tr>
                    <tr>
                      <td>Severity, KEV &amp; EPSS</td>
                      <td>Priority filtered</td>
                      <td className="spec-featured">Full metadata</td>
                      <td>Concept walkthroughs</td>
                    </tr>
                    <tr>
                      <td>Offline reading</td>
                      <td>Cached locally</td>
                      <td className="spec-featured">Bookmarks &amp; JSON backup</td>
                      <td>Local progress &amp; streaks</td>
                    </tr>
                    <tr>
                      <td>Tracking &amp; ads</td>
                      <td>None</td>
                      <td className="spec-featured">None</td>
                      <td>None</td>
                    </tr>
                    <tr>
                      <td>Price</td>
                      <td>Free</td>
                      <td className="spec-featured">Free</td>
                      <td>Free</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* 10. Trending Domains */}
          <section className="showroom-section fade-in-up">
            <div className="showroom-container">
              <div className="trending-section">
                <div>
                  <span className="showroom-eyebrow"><i aria-hidden="true" />Trending now</span>
                  <h2>What readers are following</h2>
                </div>
                <div className="trend-list">
                  {visibleDomains.map((domain, index) => (
                    <button key={domain} onClick={() => handleDomainChange(domain)}>
                      <b>{String(index + 1).padStart(2, "0")}</b>
                      <span>{domain}</span>
                      <em>{domainCount(domain)} stories</em>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      {/* 11. Sticky Bottom Briefing Bar (Synced with Model Selection) */}
      {!isScopedView && hero && (
        <aside className="sticky-briefing-bar" aria-label="Selected desk quick action">
          <div className="sticky-bar-inner">
            <div className="sticky-bar-left">
              <strong>{activeSelection.name}</strong>
              <span className="sticky-stock-status">
                <i aria-hidden="true" />
                Live · Free edition
              </span>
            </div>
            <div className="sticky-bar-right">
              <span className="sticky-bar-metric">{activeSelection.metric}</span>
              <button type="button" className="sticky-bar-cta" onClick={activeSelection.onOpen}>
                {activeSelection.cta}
              </button>
            </div>
          </div>
        </aside>
      )}
    </main>
  );
}
