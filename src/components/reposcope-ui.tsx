import { useEffect, useState, type ReactNode } from "react";
import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { useQueryErrorResetBoundary } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  ExternalLink,
  GitFork,
  LoaderCircle,
  MessageSquare,
  Search,
  Star,
} from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { useSaved } from "@/lib/saved";
import { dateLabel, formatNumber, issueRepo, type Issue, type Repository } from "@/lib/github";

export function Logo() {
  return (
    <div className="logo-grid" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <span key={index} />
      ))}
    </div>
  );
}

export function PageHeading({
  title,
  subtitle,
  eyebrow = "Workspace",
  children,
}: {
  title: string;
  subtitle: string;
  eyebrow?: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">RepoScope / {eyebrow}</p>
        <h1 className="page-title">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function SectionHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="section-title">{title}</h2>
      {children}
    </div>
  );
}

export function SearchForm({
  value = "",
  placeholder = "Repository or GitHub URL…",
  onSearch,
  button = "Explore repository",
  debounce = false,
}: {
  value?: string;
  placeholder?: string;
  onSearch: (value: string) => void;
  button?: string;
  debounce?: boolean;
}) {
  const [text, setText] = useState(value);

  useEffect(() => setText(value), [value]);
  useEffect(() => {
    if (!debounce || text.trim() === value.trim()) return;
    const timer = setTimeout(() => onSearch(text.trim()), 650);
    return () => clearTimeout(timer);
  }, [text, value, debounce, onSearch]);

  return (
    <form
      className="search-form"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <div className="search-input-wrap">
        <Search />
        <Input
          aria-label={placeholder}
          placeholder={placeholder}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <Button type="submit" className="search-submit">
        {button}
        <ArrowRight />
      </Button>
    </form>
  );
}

export function SaveButton({ repository, issue }: { repository?: Repository; issue?: Issue }) {
  const { toggle, isSaved, ready } = useSaved();
  const id = repository?.id ?? issue?.id;
  if (id === undefined) return null;
  const saved = isSaved(id);

  return (
    <Button
      variant="ghost"
      size="icon"
      title={saved ? "Remove bookmark" : "Save bookmark"}
      aria-label={saved ? "Remove bookmark" : "Save bookmark"}
      aria-pressed={saved}
      disabled={!ready}
      className={
        saved ? "shrink-0 text-primary hover:text-primary" : "shrink-0 text-muted-foreground"
      }
      onClick={() =>
        toggle(
          repository
            ? { id, kind: "repository", repository }
            : { id, kind: "issue", ...(issue ? { issue } : {}) },
        )
      }
    >
      <Bookmark className={saved ? "fill-primary/20" : ""} />
    </Button>
  );
}

export function Language({ name }: { name: string | null }) {
  return (
    <span className="inline-flex items-center gap-2 text-[11px] text-muted-foreground">
      <span className="language-dot" data-language={name ?? "Unknown"} />
      {name ?? "Not specified"}
    </span>
  );
}

export function RepoCard({ repository }: { repository: Repository }) {
  return (
    <article className="panel repo-card">
      <div className="flex items-start justify-between gap-2">
        <Link
          to="/explorer"
          search={{ q: repository.full_name }}
          className="repo-card-link flex min-w-0 items-center gap-3"
        >
          <img
            src={repository.owner.avatar_url}
            alt=""
            className="h-9 w-9 shrink-0 rounded-lg border border-border"
          />
          <div className="min-w-0">
            <p className="truncate text-[10px] text-muted-foreground">{repository.owner.login}</p>
            <h3 className="repo-slug truncate text-[13px] font-semibold transition-colors">
              {repository.name}
            </h3>
          </div>
        </Link>
        <SaveButton repository={repository} />
      </div>
      <div className="mt-4 flex min-h-5 flex-wrap items-center gap-2">
        {repository.archived && <span className="archive-badge">Archived</span>}
        <span className="text-[10px] text-muted-foreground">
          Updated {dateLabel(repository.pushed_at)}
        </span>
      </div>
      <p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
        {repository.description ?? "No description provided."}
      </p>
      <div className="mt-4 flex h-6 flex-wrap gap-1.5 overflow-hidden">
        {repository.topics?.slice(0, 3).map((topic) => (
          <span key={topic} className="topic">
            {topic}
          </span>
        ))}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Language name={repository.language} />
        <div className="flex gap-3 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Star className="h-3.5 w-3.5" />
            {formatNumber(repository.stargazers_count)}
          </span>
          <span className="flex items-center gap-1.5">
            <GitFork className="h-3.5 w-3.5" />
            {formatNumber(repository.forks_count)}
          </span>
        </div>
      </div>
    </article>
  );
}

export function IssueCard({ issue, compact = false }: { issue: Issue; compact?: boolean }) {
  return (
    <article className={compact ? "issue-row" : "panel issue-card"}>
      <div className="flex justify-between gap-3">
        <div className="min-w-0">
          <Link
            to="/explorer"
            search={{ q: issueRepo(issue) }}
            className="repo-slug text-[10px] text-muted-foreground transition-colors hover:text-primary"
          >
            {issueRepo(issue)} <span className="text-muted-foreground/60">#{issue.number}</span>
          </Link>
          <a
            href={issue.html_url}
            target="_blank"
            rel="noreferrer"
            className="mt-2 flex items-start gap-2 text-[13px] font-medium leading-5 transition-colors hover:text-primary"
          >
            <CircleDot className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
            <span className={compact ? "line-clamp-2" : ""}>{issue.title}</span>
          </a>
        </div>
        <SaveButton issue={issue} />
      </div>
      {!compact && (
        <p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
          {issue.body?.replace(/[#*`>]/g, "").slice(0, 260) || "No description provided."}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {issue.labels.slice(0, compact ? 2 : 4).map((label) => (
          <span
            key={label.name}
            className={
              label.name.toLowerCase().includes("good first")
                ? "issue-label issue-label-first"
                : "issue-label"
            }
          >
            {label.name}
          </span>
        ))}
      </div>
      <div
        className={`flex flex-wrap items-center justify-between gap-3 text-[10px] text-muted-foreground ${compact ? "mt-3" : "mt-auto border-t border-border pt-4"}`}
      >
        <span className="flex items-center gap-3">
          <span>{dateLabel(issue.created_at)}</span>
          <span className="flex items-center gap-1">
            <MessageSquare className="h-3 w-3" />
            {issue.comments}
          </span>
        </span>
        {!compact && (
          <a
            href={issue.html_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
          >
            View issue <ExternalLink className="h-3 w-3" />
          </a>
        )}
      </div>
    </article>
  );
}

export function ErrorNotice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-3 rounded-lg border border-warning/25 bg-warning/5 p-5 text-sm"
    >
      <AlertCircle className="h-5 w-5 shrink-0 text-warning" />
      <p className="min-w-0 flex-1 leading-6 text-muted-foreground">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  const boundary = useQueryErrorResetBoundary();
  return (
    <ErrorNotice
      message={
        error instanceof Error ? error.message : "This page could not load. Please try again."
      }
      onRetry={() => {
        boundary.reset();
        void router.invalidate().then(() => reset());
      }}
    />
  );
}

export function EmptyState({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="panel flex min-h-72 flex-col items-center justify-center border-dashed px-6 py-14 text-center">
      <div className="empty-state-icon mb-5">
        <Search className="h-5 w-5" />
      </div>
      <p className="eyebrow">Start exploring</p>
      <h2 className="mt-2 text-lg font-medium tracking-tight">{title}</h2>
      <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{description}</p>
      {children && <div className="mt-6">{children}</div>}
    </div>
  );
}

export function LoadingState() {
  return (
    <div className="space-y-6" aria-label="Loading GitHub data">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <LoaderCircle className="h-4 w-4 animate-spin text-primary" />
        Syncing with GitHub…
      </div>
      <div className="skeleton-line h-12 w-2/5" />
      <div className="skeleton-line h-36" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="skeleton-line h-52" />
        <div className="skeleton-line h-52" />
      </div>
    </div>
  );
}

export function Pagination({
  page,
  total,
  onChange,
  pageSize = 12,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
  pageSize?: number;
}) {
  const pages = Math.min(Math.ceil(total / pageSize), Math.ceil(1000 / pageSize));
  if (pages < 2) return null;
  return (
    <div className="mt-7 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
      <span className="text-[11px] text-muted-foreground">
        Page {page} of {pages}
        {total > 1000 ? " · First 1,000 results" : ""}
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft /> Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Next <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

export function Stat({
  label,
  value,
  icon,
  note,
}: {
  label: string;
  value: string | number;
  icon: ReactNode;
  note?: string;
}) {
  return (
    <div className="panel metric-card">
      <div className="flex items-center justify-between gap-3 text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span className="metric-icon">{icon}</span>
      </div>
      <p className="stat-value">{value}</p>
      {note && (
        <p className="mt-2 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{note}</p>
      )}
    </div>
  );
}

export function LanguageChart({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((sum, [, bytes]) => sum + bytes, 0);
  if (!total) return <p className="text-sm text-muted-foreground">No language data available.</p>;
  return (
    <>
      <div className="language-track">
        {entries.map(([name, bytes]) => (
          <div
            key={name}
            title={`${name}: ${((bytes / total) * 100).toFixed(1)}%`}
            data-language={name}
            className="language-fill"
            style={{ flexGrow: bytes }}
          />
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-x-5 gap-y-3">
        {entries.map(([name, bytes]) => (
          <div key={name} className="flex items-center gap-2 text-[11px]">
            <Language name={name} />
            <span className="font-mono text-foreground">{((bytes / total) * 100).toFixed(1)}%</span>
          </div>
        ))}
      </div>
    </>
  );
}

export function ExternalButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noreferrer">
        {children}
        <ExternalLink />
      </a>
    </Button>
  );
}
