import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { CircleDot, SlidersHorizontal, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorNotice,
  IssueCard,
  LoadingState,
  PageHeading,
  Pagination,
  RouteError,
  SearchForm,
  SectionHeading,
} from "@/components/reposcope-ui";
import {
  formatNumber,
  issuesQuery,
  languages,
  pageHead,
  parseRepository,
  validateSearch,
  type SearchParams,
} from "@/lib/github";

function issueSearch({
  q = "",
  language = "",
  label = "good first issue",
  repo = "",
}: SearchParams) {
  return [
    q,
    language ? `language:"${language}"` : "",
    label === "all" ? "" : `label:"${label}"`,
    parseRepository(repo) ? `repo:${parseRepository(repo)}` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export const Route = createFileRoute("/discovery")({
  validateSearch,
  loaderDeps: ({ search }) => ({
    query: issueSearch(search),
    page: search.page ?? 1,
  }),
  loader: async ({ context, deps }) => {
    await context.queryClient.ensureQueryData(issuesQuery(deps.query, deps.page));
  },
  head: () =>
    pageHead(
      "Open-source discovery",
      "Find real good-first-issue and help-wanted contribution opportunities across GitHub projects.",
    ),
  component: Discovery,
  pendingComponent: LoadingState,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <EmptyState title="Discovery unavailable" description="Try exploring a repository instead." />
  ),
});

function Discovery() {
  const search = Route.useSearch();
  const { q = "", language = "", label = "good first issue", repo = "", page = 1 } = search;
  const navigate = useNavigate();
  const onSearch = useCallback(
    (q: string) => {
      void navigate({
        to: "/discovery",
        search: (previous) => ({ ...previous, q, page: 1 }),
      });
    },
    [navigate],
  );
  const { data: result, refetch } = useSuspenseQuery(issuesQuery(issueSearch(search), page));

  return (
    <div className="page-enter">
      <PageHeading
        title="Find your next contribution"
        subtitle="Discover open work where your curiosity and experience can make a real difference."
        eyebrow="Open-source discovery"
      >
        <span className="status-badge">
          <Sparkles className="h-3 w-3 text-primary" /> Real open issues
        </span>
      </PageHeading>

      <section className="panel p-5">
        <div className="mb-3 flex items-center gap-2">
          <CircleDot className="h-4 w-4 text-primary" />
          <h2 className="text-xs font-medium">What would you like to work on?</h2>
        </div>
        <SearchForm
          value={q}
          placeholder="Search open issues…"
          onSearch={onSearch}
          debounce
          button="Find issues"
        />
      </section>

      <div className="panel filter-bar" aria-label="Issue filters">
        <SlidersHorizontal className="mx-1 h-4 w-4 shrink-0 text-muted-foreground" />
        <select
          aria-label="Programming language"
          className="filter-select"
          value={language}
          onChange={(event) =>
            void navigate({
              to: "/discovery",
              search: { ...search, language: event.target.value, page: 1 },
            })
          }
        >
          <option value="">All languages</option>
          {languages.map((language) => (
            <option key={language}>{language}</option>
          ))}
        </select>
        <select
          aria-label="Issue label"
          className="filter-select"
          value={label}
          onChange={(event) =>
            void navigate({
              to: "/discovery",
              search: {
                ...search,
                label:
                  event.target.value === "help wanted"
                    ? "help wanted"
                    : event.target.value === "all"
                      ? "all"
                      : "good first issue",
                page: 1,
              },
            })
          }
        >
          <option value="good first issue">Good first issue</option>
          <option value="help wanted">Help wanted</option>
          <option value="all">All open issues</option>
        </select>
        <Input
          aria-label="Filter by repository"
          placeholder="owner/repository"
          value={repo}
          className="h-[38px] max-w-64 bg-background font-mono text-[11px]"
          onChange={(event) =>
            void navigate({
              to: "/discovery",
              search: { ...search, repo: event.target.value, page: 1 },
              replace: true,
            })
          }
        />
      </div>
      {repo && !parseRepository(repo) && (
        <p className="mb-5 text-xs text-warning" role="status">
          Enter a complete owner/repository name to apply this filter.
        </p>
      )}

      <SectionHeading title="Contribution opportunities">
        <span className="font-mono text-[10px] text-muted-foreground">
          {result.data ? formatNumber(result.data.total_count) : "—"} open issues
        </span>
      </SectionHeading>
      {result.error !== null ? (
        <ErrorNotice message={result.error} onRetry={() => void refetch()} />
      ) : (
        <>
          {result.data.items.length ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {result.data.items.map((issue) => (
                <IssueCard key={issue.id} issue={issue} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No opportunities found"
              description="Try another language, label, repository, or search term."
            />
          )}
          <Pagination
            page={page}
            total={result.data.total_count}
            onChange={(page) => void navigate({ to: "/discovery", search: { ...search, page } })}
          />
        </>
      )}
    </div>
  );
}
