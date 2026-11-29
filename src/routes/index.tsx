import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CircleDot,
  Code2,
  GitFork,
  Github,
  Globe2,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorNotice,
  IssueCard,
  Language,
  LoadingState,
  RepoCard,
  RouteError,
  SearchForm,
  SectionHeading,
  Stat,
} from "@/components/reposcope-ui";
import {
  issuesQuery,
  pageHead,
  repositoriesQuery,
  trendingSearch,
  formatNumber,
} from "@/lib/github";
import { useSaved } from "@/lib/saved";

export const Route = createFileRoute("/")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(repositoriesQuery(trendingSearch())),
      context.queryClient.ensureQueryData(issuesQuery('label:"good first issue"')),
    ]);
  },
  head: () =>
    pageHead(
      "Dashboard",
      "Understand repositories. Discover opportunities. Build better software with RepoScope’s live GitHub intelligence.",
    ),
  component: Dashboard,
  pendingComponent: LoadingState,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <EmptyState title="Dashboard unavailable" description="Please return to RepoScope shortly." />
  ),
});

function Dashboard() {
  const navigate = useNavigate();
  const { data: trending, refetch: reloadTrending } = useSuspenseQuery(
    repositoriesQuery(trendingSearch()),
  );
  const { data: opportunities, refetch: reloadIssues } = useSuspenseQuery(
    issuesQuery('label:"good first issue"'),
  );
  const { recent, items } = useSaved();
  const repos = trending.data?.items ?? [];
  const distribution = Object.entries(
    repos.reduce<Record<string, number>>((counts, repo) => {
      if (repo.language) counts[repo.language] = (counts[repo.language] ?? 0) + 1;
      return counts;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxLanguageCount = distribution[0]?.[1] ?? 1;

  return (
    <div className="page-enter">
      <section className="dashboard-hero">
        <div className="hero-content">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="eyebrow">Engineering intelligence, in real time</p>
            <span className="status-badge">
              <span className="status-dot" /> Live GitHub data
            </span>
          </div>
          <h1 className="hero-title">
            Explore the code shaping <span>tomorrow.</span>
          </h1>
          <p className="hero-description">
            Search the public GitHub ecosystem, understand project health, and find your next
            meaningful contribution—all from one focused workspace.
          </p>
          <SearchForm
            onSearch={(q) => {
              if (q) void navigate({ to: "/explorer", search: { q } });
            }}
          />
          <div className="search-shortcuts">
            <span>Try a project</span>
            {["facebook/react", "vercel/next.js", "microsoft/vscode"].map((q) => (
              <Link
                key={q}
                to="/explorer"
                search={{ q }}
                className="repo-slug flex items-center gap-1.5 transition-colors hover:text-primary"
              >
                {q}
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="stats-grid mb-8" aria-label="Workspace metrics">
        <Stat
          label="Active repositories"
          value={trending.data ? formatNumber(trending.data.total_count) : "—"}
          icon={<Github className="h-4 w-4 text-info" />}
          note="1k+ stars · pushed in the last 7 days"
        />
        <Stat
          label="Open opportunities"
          value={opportunities.data ? formatNumber(opportunities.data.total_count) : "—"}
          icon={<CircleDot className="h-4 w-4 text-primary" />}
          note="Open issues labeled good first issue"
        />
        <Stat
          label="Languages in focus"
          value={trending.data ? distribution.length : "—"}
          icon={<Code2 className="h-4 w-4 text-warning" />}
          note="Across the 12 featured repositories"
        />
        <Stat
          label="Your collection"
          value={items.length}
          icon={<Bookmark className="h-4 w-4 text-muted-foreground" />}
          note="Saved locally on this device"
        />
      </section>

      <div className="dashboard-columns">
        <div className="min-w-0">
          <section className="mb-8">
            <SectionHeading title="Trending repositories">
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="text-[11px] text-muted-foreground"
              >
                <Link to="/explorer" search={{ q: trendingSearch() }}>
                  View all <ArrowRight />
                </Link>
              </Button>
            </SectionHeading>
            <div className="mb-4 flex items-center gap-2 text-[10px] text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              Star leaders with recent project activity
            </div>
            {trending.error !== null ? (
              <ErrorNotice message={trending.error} onRetry={() => void reloadTrending()} />
            ) : (
              <div className="repo-grid">
                {repos.slice(0, 3).map((repo) => (
                  <RepoCard key={repo.id} repository={repo} />
                ))}
              </div>
            )}
          </section>

          <section className="panel mb-8">
            <div className="panel-header">
              <div>
                <h2 className="section-title">Recently explored</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Your trail through the ecosystem
                </p>
              </div>
              <Globe2 className="h-4 w-4 text-muted-foreground" />
            </div>
            <div className="px-5">
              {recent.length ? (
                recent.slice(0, 4).map((repo) => (
                  <Link
                    key={repo.id}
                    to="/explorer"
                    search={{ q: repo.full_name }}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-4 last:border-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <img
                        src={repo.owner.avatar_url}
                        alt=""
                        className="h-8 w-8 rounded-lg border border-border"
                      />
                      <div className="min-w-0">
                        <p className="repo-slug truncate text-[11px] font-medium">
                          {repo.full_name}
                        </p>
                        <p className="mt-1 line-clamp-1 text-[10px] text-muted-foreground">
                          {repo.description}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <Language name={repo.language} />
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </Link>
                ))
              ) : (
                <div className="flex min-h-32 items-center justify-center gap-4 py-8">
                  <Globe2 className="h-6 w-6 shrink-0 text-muted-foreground" />
                  <div>
                    <p className="text-xs font-medium">Your trail starts here</p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      Open a repository and it will appear here.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </section>

          <section className="panel">
            <div className="panel-header">
              <div>
                <h2 className="section-title">Language landscape</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Distribution across the featured set
                </p>
              </div>
              <Code2 className="h-4 w-4 text-info" />
            </div>
            <div className="panel-body">
              {distribution.slice(0, 6).map(([language, count]) => (
                <Link
                  key={language}
                  to="/explorer"
                  search={{ q: `language:${language} stars:>1000` }}
                  className="language-overview-row rounded-md transition-colors hover:bg-muted/50"
                >
                  <Language name={language} />
                  <div className="language-overview-track">
                    <div
                      className="language-overview-fill"
                      style={{ width: `${(count / maxLanguageCount) * 100}%` }}
                    />
                  </div>
                  <span className="text-right font-mono text-[10px] text-muted-foreground">
                    {count}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <aside className="dashboard-aside">
          <section className="panel mb-6">
            <div className="panel-header">
              <div>
                <h2 className="section-title">Start contributing</h2>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  Small steps. Meaningful impact.
                </p>
              </div>
              <GitFork className="h-4 w-4 text-primary" />
            </div>
            <div className="px-5">
              {opportunities.error !== null ? (
                <div className="py-5">
                  <ErrorNotice message={opportunities.error} onRetry={() => void reloadIssues()} />
                </div>
              ) : (
                opportunities.data?.items
                  .slice(0, 3)
                  .map((issue) => <IssueCard key={issue.id} issue={issue} compact />)
              )}
            </div>
            <div className="border-t border-border p-4">
              <Button asChild variant="outline" className="w-full text-xs">
                <Link to="/discovery">
                  Discover opportunities <ArrowRight />
                </Link>
              </Button>
            </div>
          </section>

          <section className="panel p-5">
            <div className="metric-icon mb-5">
              <Sparkles className="h-4 w-4 text-info" />
            </div>
            <h2 className="section-title">A clearer perspective.</h2>
            <p className="mt-3 text-xs leading-6 text-muted-foreground">
              Put two projects side by side. Compare their communities, languages, and activity
              without reducing software to a score.
            </p>
            <Button asChild variant="ghost" className="mt-4 px-0 text-xs text-primary">
              <Link to="/compare">
                Compare repositories <ArrowRight />
              </Link>
            </Button>
          </section>
        </aside>
      </div>
    </div>
  );
}
