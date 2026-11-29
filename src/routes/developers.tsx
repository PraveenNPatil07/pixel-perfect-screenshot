import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Suspense, useCallback } from "react";
import { Activity, Building2, GitBranch, MapPin, Users, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorNotice,
  ExternalButton,
  LanguageChart,
  LoadingState,
  PageHeading,
  Pagination,
  RepoCard,
  RouteError,
  SearchForm,
  SectionHeading,
  Stat,
} from "@/components/reposcope-ui";
import {
  dateLabel,
  developerEventsQuery,
  developerQuery,
  developerReposQuery,
  formatNumber,
  pageHead,
  repositoriesQuery,
  validateSearch,
} from "@/lib/github";

export const Route = createFileRoute("/developers")({
  validateSearch,
  loaderDeps: ({ search }) => ({ q: search.q ?? "", page: search.page ?? 1 }),
  loader: async ({ context, deps }) => {
    if (deps.q)
      await Promise.all([
        context.queryClient.ensureQueryData(developerQuery(deps.q)),
        context.queryClient.ensureQueryData(developerReposQuery(deps.q, deps.page)),
        context.queryClient.ensureQueryData(repositoriesQuery(`user:${deps.q}`, 1)),
        context.queryClient.ensureQueryData(developerEventsQuery(deps.q)),
      ]);
  },
  head: () =>
    pageHead(
      "Developer explorer",
      "Explore GitHub developers, public repositories, languages and recent public contributions.",
    ),
  component: Developers,
  pendingComponent: LoadingState,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <EmptyState title="Developer not found" description="Check the public GitHub username." />
  ),
});

function Developers() {
  const { q = "", page = 1 } = Route.useSearch();
  const navigate = useNavigate();
  const onSearch = useCallback(
    (value: string) => {
      const username = value
        .replace(/^https?:\/\/github\.com\//, "")
        .replace(/\/$/, "")
        .replace(/^@/, "");
      void navigate({ to: "/developers", search: { q: username, page: 1 } });
    },
    [navigate],
  );

  return (
    <div className="page-enter">
      <PageHeading
        title="Developer explorer"
        subtitle="Meet the people behind the projects through their public work and activity."
        eyebrow="Developer intelligence"
      />
      <div className="panel mb-7 p-5">
        <SearchForm
          value={q}
          placeholder="Enter a GitHub username or profile URL…"
          button="Find developer"
          onSearch={onSearch}
        />
      </div>
      {q ? (
        <Suspense fallback={<LoadingState />}>
          <DeveloperProfile username={q} page={page} />
        </Suspense>
      ) : (
        <EmptyState
          title="Behind every repository is a developer"
          description="Explore a public GitHub profile to discover their projects and recent activity."
        >
          <div className="flex flex-wrap justify-center gap-2">
            {["torvalds", "sindresorhus", "gaearon"].map((username) => (
              <Button asChild key={username} variant="outline" size="sm">
                <Link to="/developers" search={{ q: username }}>
                  <UserRound /> {username}
                </Link>
              </Button>
            ))}
          </div>
        </EmptyState>
      )}
    </div>
  );
}

function DeveloperProfile({ username, page }: { username: string; page: number }) {
  const { data: result, refetch } = useSuspenseQuery(developerQuery(username));
  if (result.error !== null)
    return <ErrorNotice message={result.error} onRetry={() => void refetch()} />;
  const user = result.data;

  return (
    <>
      <section className="panel profile-header">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="flex min-w-0 items-start gap-5">
            <img
              src={user.avatar_url}
              alt={`${user.login} avatar`}
              className="repository-avatar h-20 w-20 shrink-0"
            />
            <div className="min-w-0">
              <p className="eyebrow">Public developer profile</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight">
                {user.name ?? user.login}
              </h2>
              <p className="repo-slug mt-1 text-xs text-primary">@{user.login}</p>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                {user.bio ?? "No public bio provided."}
              </p>
              <div className="mt-4 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                {user.location && (
                  <span className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" /> {user.location}
                  </span>
                )}
                {user.company && (
                  <span className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5" /> {user.company}
                  </span>
                )}
                <span>Joined {dateLabel(user.created_at)}</span>
              </div>
            </div>
          </div>
          <ExternalButton href={user.html_url}>GitHub profile</ExternalButton>
        </div>
      </section>

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <Stat
          label="Public repositories"
          value={formatNumber(user.public_repos)}
          icon={<GitBranch className="h-4 w-4 text-info" />}
          note="Projects visible on this profile"
        />
        <Stat
          label="Followers"
          value={formatNumber(user.followers)}
          icon={<Users className="h-4 w-4 text-primary" />}
          note="GitHub accounts following this developer"
        />
        <Stat
          label="Following"
          value={formatNumber(user.following)}
          icon={<UserRound className="h-4 w-4 text-warning" />}
          note="Developers they follow"
        />
      </div>
      <Suspense fallback={<LoadingState />}>
        <DeveloperProjects username={username} page={page} total={user.public_repos} />
      </Suspense>
    </>
  );
}

function DeveloperProjects({
  username,
  page,
  total,
}: {
  username: string;
  page: number;
  total: number;
}) {
  const { data: repos, refetch } = useSuspenseQuery(developerReposQuery(username, page));
  const { data: popular, refetch: reloadPopular } = useSuspenseQuery(
    repositoriesQuery(`user:${username}`, 1),
  );
  const { data: events, refetch: reloadEvents } = useSuspenseQuery(developerEventsQuery(username));
  const navigate = useNavigate();
  const counts = (repos.data ?? []).reduce<Record<string, number>>((data, repo) => {
    if (repo.language) data[repo.language] = (data[repo.language] ?? 0) + 1;
    return data;
  }, {});

  return (
    <>
      <section className="mb-9">
        <SectionHeading title="Most starred repositories">
          <span className="text-[10px] text-muted-foreground">Across public work</span>
        </SectionHeading>
        {popular.error !== null ? (
          <ErrorNotice message={popular.error} onRetry={() => void reloadPopular()} />
        ) : popular.data.items.length ? (
          <div className="repo-grid">
            {popular.data.items.slice(0, 3).map((repo) => (
              <RepoCard key={repo.id} repository={repo} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No public repositories found.</p>
        )}
      </section>

      <section className="mb-9">
        <SectionHeading title="Public repositories">
          <span className="text-[10px] text-muted-foreground">Recently pushed</span>
        </SectionHeading>
        {repos.error !== null ? (
          <ErrorNotice message={repos.error} onRetry={() => void refetch()} />
        ) : (
          <>
            <div className="search-results-grid">
              {repos.data.map((repo) => (
                <RepoCard key={repo.id} repository={repo} />
              ))}
            </div>
            <Pagination
              page={page}
              total={total}
              onChange={(page) =>
                void navigate({ to: "/developers", search: { q: username, page } })
              }
            />
          </>
        )}
      </section>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="section-title">Languages on this page</h2>
              <p className="mt-1 text-[10px] text-muted-foreground">
                Repository count, not code volume
              </p>
            </div>
            <GitBranch className="h-4 w-4 text-info" />
          </div>
          <div className="panel-body">
            <LanguageChart data={counts} />
          </div>
        </section>
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="section-title">Recent public activity</h2>
              <p className="mt-1 text-[10px] text-muted-foreground">Public events only</p>
            </div>
            <Activity className="h-4 w-4 text-primary" />
          </div>
          <div className="panel-body pt-1">
            {events.error !== null ? (
              <ErrorNotice message={events.error} onRetry={() => void reloadEvents()} />
            ) : events.data.length ? (
              events.data.map((event) => (
                <div key={event.id} className="activity-row">
                  <GitBranch className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0">
                    <p className="text-xs">
                      {event.type.replace(/Event$/, "").replace(/([a-z])([A-Z])/g, "$1 $2")} ·{" "}
                      <Link
                        to="/explorer"
                        search={{ q: event.repo.name }}
                        className="repo-slug break-words text-muted-foreground hover:text-primary"
                      >
                        {event.repo.name}
                      </Link>
                    </p>
                    <p className="mt-1 text-[10px] text-muted-foreground">
                      {dateLabel(event.created_at)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-5 text-sm leading-6 text-muted-foreground">
                No recent public activity available. Private contributions are not shown.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}
