"use client";

import { Bookmark, Check, Download, Menu, Moon, RefreshCw, Search, ShieldCheck, Sun, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import type { RealIntelligenceItem, RealIntelligenceResponse } from "../../../lib/models";
import { formatDate, plainTitle, relativeTime, type Domain } from "../../../lib/editorial";

function OriginalLogoMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M22 19.2727C22 20.779 20.779 22 19.2727 22H14.7273C13.221 22 12 20.779 12 19.2727V12H19.2727C20.779 12 22 13.221 22 14.7273V19.2727Z" fill="#68C4FF" />
      <path d="M20 2C21.1046 2 22 2.89543 22 4V7C22 8.10457 21.1046 9 20 9H17C15.8954 9 15 8.10457 15 7V4C15 2.89543 15.8954 2 17 2H20Z" fill="#0C79D8" />
      <path d="M7 15C8.10457 15 9 15.8954 9 17V20C9 21.1046 8.10457 22 7 22H4C2.89543 22 2 21.1046 2 20V17C2 15.8954 2.89543 15 4 15H7Z" fill="#0C79D8" />
      <path d="M12 12H4.72727C3.22104 12 2 10.779 2 9.27273V4.72727C2 3.22104 3.22104 2 4.72727 2H9.27273C10.779 2 12 3.22104 12 4.72727V12Z" fill="#2E9EFF" />
    </svg>
  );
}

type Props = {
  data: RealIntelligenceResponse;
  now: number;
  edition: "cyber" | "general";
  domain: Domain | "Latest";
  domains: Domain[];
  query: string;
  mobileMenu: boolean;
  isOnline: boolean;
  isRefreshing: boolean;
  canInstall: boolean;
  theme: "light" | "dark";
  savedCount: number;
  unreadAlertCount: number;
  breaking: RealIntelligenceItem | null;
  refreshMessage: string | null;
  notice: string | null;
  onEditionChange: (edition: "cyber" | "general") => void;
  onDomainChange: (domain: Domain | "Latest") => void;
  onQueryChange: (query: string) => void;
  onToggleMenu: () => void;
  onToggleTheme: () => void;
  onRefresh: () => void;
  onInstall: () => void;
  onOpenSaved: () => void;
  onOpenSources: () => void;
  onOpenStory: (item: RealIntelligenceItem) => void;
  onDismissRefresh: () => void;
  onDismissNotice: () => void;
};

export function EditionHeader(props: Props) {
  const [searchOpen, setSearchOpen] = useState(false);
  const currentSources = props.data.sources.filter((source) => source.status === "current").length;
  const navDomains = props.domains.slice(0, 4);
  const hasDot = props.savedCount > 0 || props.unreadAlertCount > 0;

  return (
    <>
      <header className="site-header">
        <div className="showroom-nav">
          <div className="nav-left">
            <button
              type="button"
              className="mobile-menu-button nav-icon-btn"
              onClick={props.onToggleMenu}
              aria-expanded={props.mobileMenu}
              aria-label="News sections"
            >
              {props.mobileMenu ? <X size={19} strokeWidth={1.8} /> : <Menu size={19} strokeWidth={1.8} />}
            </button>

            <button
              type="button"
              className="masthead-title"
              onClick={() => props.onDomainChange("Latest")}
              aria-label="Cyber Chronicle home"
            >
              <span className="brand-logo-wrap">
                <OriginalLogoMark />
              </span>
              <strong>Cyber Chronicle</strong>
            </button>
          </div>

          <nav className={props.mobileMenu ? "section-nav nav-open" : "section-nav"} aria-label="News sections">
            <button className={props.domain === "Latest" ? "active" : ""} onClick={() => props.onDomainChange("Latest")}>
              Latest
            </button>
            {navDomains.map((domain) => (
              <button key={domain} className={props.domain === domain ? "active" : ""} onClick={() => props.onDomainChange(domain)}>
                {domain}
              </button>
            ))}
            <button
              type="button"
              className="nav-edition-toggle"
              aria-pressed={props.edition === "general"}
              onClick={() => props.onEditionChange(props.edition === "cyber" ? "general" : "cyber")}
            >
              {props.edition === "cyber" ? "General edition" : "Cyber edition"}
            </button>
          </nav>

          <div className="nav-right">
            <label className={`header-search${searchOpen || props.query ? " is-open" : ""}`}>
              <button
                type="button"
                className="header-search-trigger"
                aria-label="Toggle search"
                onClick={() => setSearchOpen((value) => !value)}
              >
                <Search size={18} strokeWidth={1.8} aria-hidden="true" />
              </button>
              <input
                value={props.query}
                onChange={(event) => props.onQueryChange(event.target.value)}
                placeholder={`Search ${props.edition === "cyber" ? "briefings" : "news"}…`}
                aria-label="Search the news"
                onFocus={() => setSearchOpen(true)}
              />
              {props.query && (
                <button type="button" onClick={() => props.onQueryChange("")} aria-label="Clear search">
                  <X size={14} strokeWidth={2} />
                </button>
              )}
            </label>

            {props.canInstall && (
              <button className="nav-icon-btn" onClick={props.onInstall} aria-label="Install app" title="Install app">
                <Download size={18} strokeWidth={1.8} />
              </button>
            )}
            <button
              className="nav-icon-btn"
              onClick={props.onRefresh}
              disabled={props.isRefreshing || !props.isOnline}
              aria-label="Refresh edition"
              title={`Free edition · ${currentSources}/${props.data.sources.length} sources reporting`}
            >
              <RefreshCw className={props.isRefreshing ? "spin" : ""} size={17} strokeWidth={1.8} />
            </button>
            <button
              className="nav-icon-btn"
              onClick={props.onToggleTheme}
              aria-label={`Switch to ${props.theme === "light" ? "dark" : "light"} theme`}
              title={`Switch to ${props.theme === "light" ? "dark" : "light"} theme`}
            >
              {props.theme === "light" ? <Moon size={18} strokeWidth={1.8} /> : <Sun size={18} strokeWidth={1.8} />}
            </button>
            <button
              className="nav-icon-btn nav-badge-btn"
              onClick={props.onOpenSaved}
              aria-label={props.savedCount ? `Saved stories (${props.savedCount})` : "Saved stories"}
              title={props.savedCount ? `${props.savedCount} saved` : "Saved stories"}
            >
              <Bookmark size={18} strokeWidth={1.8} />
              {hasDot && <span className="nav-dot-badge" aria-hidden="true" />}
            </button>
          </div>
        </div>
      </header>

      <div className="showroom-status-strip">
        <span className="edition-status">
          <i aria-hidden="true" />
          {props.isOnline ? "Free edition" : "Offline"} · {currentSources}/{props.data.sources.length} sources reporting
        </span>
        <span className="showroom-status-dot" aria-hidden="true">·</span>
        <span>Updated {formatDate(props.data.lastSuccessfulAt ?? new Date(props.now).toISOString())}</span>
        {props.breaking && (
          <button type="button" className="showroom-breaking-link" onClick={() => props.breaking && props.onOpenStory(props.breaking)}>
            <strong>Breaking</strong> {plainTitle(props.breaking)} <span>({relativeTime(props.breaking.publishedAt)})</span>
          </button>
        )}
        <button type="button" className="showroom-sources-link" onClick={props.onOpenSources}>
          Sources &amp; status
        </button>
      </div>

      {props.refreshMessage && (
        <div className="refresh-note">
          <Check size={15} />
          <span>{props.refreshMessage}</span>
          <button onClick={props.onDismissRefresh} aria-label="Dismiss update message"><X size={14} /></button>
        </div>
      )}
      <AnimatePresence>
        {props.notice && (
          <motion.div className="refresh-note alert-banner" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
            <ShieldCheck size={15} />
            <span style={{ flex: 1 }}>{props.notice}</span>
            <button onClick={props.onDismissNotice} aria-label="Dismiss notice"><X size={14} /></button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
