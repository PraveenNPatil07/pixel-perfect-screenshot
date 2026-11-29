import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  Archive,
  BookOpen,
  Calendar,
  CircleDot,
  Eye,
  GitCommitHorizontal,
  GitFork,
  Star,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorNotice,
  ExternalButton,
  Language,
  LanguageChart,
  LoadingState,
  PageHeading,
  Pagination,
  RepoCard,
  RouteError,
  SaveButton,
  SearchForm,
  SectionHeading,
  Stat,
} from "@/components/reposcope-ui";
import {
  commitsQuery,
  contributorsQuery,
  dateLabel,
  formatNumber,
  languagesQuery,
  pageHead,
  parseRepository,
  repositoriesQuery,
  repositoryQuery,
  validateSearch,
} from "@/lib/github";
import { useSaved } from "@/lib/saved";

const queryText = "stars:>10000 archived:false";

export const Route = createFileRoute("/explorer")({
  validateSearch,
  loaderDeps: ({ search }) => ({
    q: search.q ?? queryText,
    page: search.page ?? 1,
  }),
  loader: async ({ context, deps }) => {
    const name = parseRepository(deps.q);
    if (name) await context.queryClient.ensureQueryData(repositoryQuery(name));
    else await context.queryClient.ensureQueryData(repositoriesQuery(deps.q, deps.page));
  },
  head: () =>
    pageHead(
      "Repository explorer",
      "Explore live repository statistics, programming languages, contributors and recent commits on RepoScope.",
    ),
  component: Explorer,
  pendingComponent: LoadingState,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <EmptyState title="Repository not found" description="Check the repository name on GitHub." />
  ),
});

function Explorer() {
  const { q = "", page = 1 } = Route.useSearch();
  const navigate = useNavigate();
  const onSearch = useCallback(
    (text: string) => {
      void navigate({ to: "/explorer", search: { q: text, page: 1 } });
    },
    [navigate],
  );
  const name = parseRepository(q);

  return (
    <div className="page-enter">
      <PageHeading
        title="Repository explorer"
        subtitle="Go beyond the README. Understand the code, community, and activity behind a project."
        eyebrow="Repository intelligence"
      >
        <span className="status-badge">
          <span className="status-dot" /> Live project data
        </span>
      </PageHeading>
      <div className="mb-7">
        <SearchForm value={q} onSearch={onSearch} debounce button="Explore" />
      </div>
      <Suspense fallback={<LoadingState />}>
        {name ? (
          <RepositoryDetails name={name} />
        ) : (
          <RepositoryResults q={q || queryText} page={page} />
        )}
      </Suspense>
    </div>
  );
}

function RepositoryResults({ q, page }: { q: string; page: number }) {
  const { data: result, refetch } = useSuspenseQuery(repositoriesQuery(q, page));
  const navigate = useNavigate();
  if (result.error !== null)
    return <ErrorNotice message={result.error} onRetry={() => void refetch()} />;

  return (
    <>
      <SectionHeading title={q === queryText ? "Explore established projects" : "Search results"}>
        <span className="font-mono text-[10px] text-muted-foreground">
          {formatNumber(result.data.total_count)} repositories
        </span>
      </SectionHeading>
      {result.data.items.length ? (
        <div className="search-results-grid">
          {result.data.items.map((repo) => (
            <RepoCard key={repo.id} repository={repo} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No repositories found"
          description="Try a different name, language, or search term."
        />
      )}
      <Pagination
        page={page}
        total={result.data.total_count}
        onChange={(page) => void navigate({ to: "/explorer", search: { q, page } })}
      />
    </>
  );
}

export function RepositoryDetails({ name }: { name: string }) {
  const { data: result, refetch } = useSuspenseQuery(repositoryQuery(name));
  const { remember } = useSaved();
  const repo = result.data;

  useEffect(() => {
    if (repo) remember(repo);
  }, [repo, remember]);

  if (result.error !== null)
    return <ErrorNotice message={result.error} onRetry={() => void refetch()} />;
  if (!repo) return null;

  return (
    <>
      <section className="panel repo-detail-header">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-start gap-4">
            <img
              src={repo.owner.avatar_url}
              alt={`${repo.owner.login} avatar`}
              className="repository-avatar h-14 w-14 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="eyebrow">Repository profile</p>
                {repo.archived && (
                  <span className="archive-badge">
                    <Archive className="h-3 w-3" /> Archived
                  </span>
                )}
              </div>
              <h2 className="repo-slug mt-2 break-words text-xl font-semibold sm:text-2xl">
                <span className="text-muted-foreground">{repo.owner.login} / </span>
                {repo.name}
              </h2>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                {repo.description ?? "No description provided."}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SaveButton repository={repo} />
            <ExternalButton href={repo.html_url}>View on GitHub</ExternalButton>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {repo.topics?.slice(0, 8).map((topic) => (
            <span key={topic} className="topic">
              {topic}
            </span>
          ))}
        </div>
      </section>

      <div className="stats-grid mb-5">
        <Stat
          label="Stars"
          value={formatNumber(repo.stargazers_count)}
          icon={<Star className="h-4 w-4 text-warning" />}
          note="Community bookmarks on GitHub"
        />
        <Stat
          label="Forks"
          value={formatNumber(repo.forks_count)}
          icon={<GitFork className="h-4 w-4 text-info" />}
          note="Public copies of the project"
        />
        <Stat
          label="Watchers"
          value={formatNumber(repo.subscribers_count ?? repo.watchers_count)}
          icon={<Eye className="h-4 w-4 text-primary" />}
          note="People watching repository activity"
        />
        <Stat
          label="Open issues & PRs"
          value={formatNumber(repo.open_issues_count)}
          icon={<CircleDot className="h-4 w-4 text-muted-foreground" />}
          note="Combined open work items"
        />
      </div>

      <div className="metadata-strip">
        <Language name={repo.language} />
        <span className="flex items-center gap-2">
          <BookOpen className="h-3.5 w-3.5" />
          {repo.license?.spdx_id ?? "No license specified"}
        </span>
        <span className="flex items-center gap-2">
          <Calendar className="h-3.5 w-3.5" /> Created {dateLabel(repo.created_at)}
        </span>
        <span>Updated {dateLabel(repo.updated_at)}</span>
        <span>Last push {dateLabel(repo.pushed_at)}</span>
      </div>

      <Suspense fallback={<LoadingState />}>
        <RepositoryExtra name={name} />
      </Suspense>
    </>
  );
}

function RepositoryExtra({ name }: { name: string }) {
  const { data: languages, refetch: reloadLanguages } = useSuspenseQuery(languagesQuery(name));
  const { data: commits, refetch: reloadCommits } = useSuspenseQuery(commitsQuery(name));
  const [page, setPage] = useState(1);
  const { data: contributors, refetch: reloadContributors } = useSuspenseQuery(
    contributorsQuery(name, page),
  );

  return (
    <div className="detail-layout">
      <section className="panel min-w-0">
        <div className="panel-header">
          <div>
            <h2 className="section-title">Recent commits</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">
              The latest changes on the default branch
            </p>
          </div>
          <GitCommitHorizontal className="h-4 w-4 text-info" />
        </div>
        <div className="panel-body pt-1">
          {commits.error !== null ? (
            <ErrorNotice message={commits.error} onRetry={() => void reloadCommits()} />
          ) : commits.data.length ? (
            <div className="commit-list">
              {commits.data.map((commit) => (
                <div key={commit.sha} className="commit-item">
                  <span className="commit-marker">
                    <GitCommitHorizontal className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <a
                      href={commit.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="line-clamp-2 text-xs font-medium leading-5 transition-colors hover:text-primary"
                    >
                      {commit.commit.message.split("\n")[0]}
                    </a>
                    <p className="mt-2 text-[10px] text-muted-foreground">
                      {commit.author?.login ?? commit.commit.author.name} ·{" "}
                      {dateLabel(commit.commit.author.date)}
                    </p>
                  </div>
                  <code className="commit-hash">{commit.sha.slice(0, 7)}</code>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-5 text-sm text-muted-foreground">No commits found.</p>
          )}
        </div>
      </section>

      <div className="space-y-5">
        <section className="panel">
          <div className="panel-header">
            <h2 className="section-title">Language distribution</h2>
            <span className="text-[10px] text-muted-foreground">By bytes</span>
          </div>
          <div className="panel-body">
            {languages.error !== null ? (
              <ErrorNotice message={languages.error} onRetry={() => void reloadLanguages()} />
            ) : (
              <LanguageChart data={languages.data} />
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="section-title">Contributors</h2>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Ranked by public contributions
              </p>
            </div>
            <Users className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="panel-body">
            {contributors.error !== null ? (
              <ErrorNotice message={contributors.error} onRetry={() => void reloadContributors()} />
            ) : (
              <>
                <div className="contributor-grid">
                  {contributors.data.map((person) => (
                    <a
                      key={person.id}
                      href={person.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="contributor-card"
                      aria-label={`View ${person.login} on GitHub, ${person.contributions} contributions`}
                    >
                      <img src={person.avatar_url} alt="" className="h-8 w-8 shrink-0 rounded-md" />
                      <span className="min-w-0">
                        <span className="repo-slug block truncate text-[10px] font-medium">
                          {person.login}
                        </span>
                        <span className="mt-1 block text-[9px] text-muted-foreground">
                          {formatNumber(person.contributions)} contributions
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    Previous
                  </Button>
                  <span className="font-mono text-[9px] text-muted-foreground">Page {page}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={contributors.data.length < 20}
                    onClick={() => setPage(page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
