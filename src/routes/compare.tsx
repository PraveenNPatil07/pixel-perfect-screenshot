import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import {
  Archive,
  ArrowLeftRight,
  GitCompareArrows,
  LoaderCircle,
  Scale,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  ErrorNotice,
  ExternalButton,
  Language,
  LanguageChart,
  LoadingState,
  PageHeading,
  RouteError,
  SaveButton,
} from "@/components/reposcope-ui";
import {
  contributorsQuery,
  dateLabel,
  formatDifference,
  formatNumber,
  languagesQuery,
  pageHead,
  parseRepository,
  repositoryQuery,
  validateSearch,
  type Repository,
} from "@/lib/github";

export const Route = createFileRoute("/compare")({
  validateSearch,
  loaderDeps: ({ search }) => ({
    left: search.left ?? "",
    right: search.right ?? "",
  }),
  loader: async ({ context, deps }) => {
    const left = parseRepository(deps.left);
    const right = parseRepository(deps.right);
    if (left && right)
      await Promise.all([
        context.queryClient.ensureQueryData(repositoryQuery(left)),
        context.queryClient.ensureQueryData(repositoryQuery(right)),
      ]);
  },
  head: () =>
    pageHead(
      "Compare repositories",
      "Compare live GitHub repository stars, forks, contributors, languages and recent activity side by side.",
    ),
  component: Compare,
  pendingComponent: LoadingState,
  errorComponent: RouteError,
  notFoundComponent: () => (
    <EmptyState title="Comparison unavailable" description="Check both repository names." />
  ),
});

function Compare() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [left, setLeft] = useState(search.left ?? "facebook/react");
  const [right, setRight] = useState(search.right ?? "vuejs/core");
  const [error, setError] = useState("");
  const first = parseRepository(search.left ?? "");
  const second = parseRepository(search.right ?? "");

  return (
    <div className="page-enter">
      <PageHeading
        title="Compare with context"
        subtitle="Put repository scale, technology, and activity side by side—without reducing software to a score."
        eyebrow="Repository comparison"
      >
        <span className="status-badge">
          <Scale className="h-3 w-3 text-info" /> Neutral by design
        </span>
      </PageHeading>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          const l = parseRepository(left);
          const r = parseRepository(right);
          if (!l || !r) {
            setError("Enter two valid owner/repository names or GitHub repository URLs.");
            return;
          }
          setError("");
          void navigate({ to: "/compare", search: { left: l, right: r } });
        }}
        className="panel compare-form"
      >
        <Input
          aria-label="First repository"
          value={left}
          onChange={(event) => setLeft(event.target.value)}
          className="compare-input"
          placeholder="owner/repository"
        />
        <Button
          variant="ghost"
          type="button"
          size="icon"
          title="Swap repositories"
          aria-label="Swap repositories"
          onClick={() => {
            setLeft(right);
            setRight(left);
          }}
        >
          <ArrowLeftRight />
        </Button>
        <Input
          aria-label="Second repository"
          value={right}
          onChange={(event) => setRight(event.target.value)}
          className="compare-input"
          placeholder="owner/repository"
        />
        <Button type="submit" className="h-[42px]">
          <GitCompareArrows /> Compare
        </Button>
      </form>
      {error && (
        <div className="mb-5">
          <ErrorNotice message={error} />
        </div>
      )}
      {first && second ? (
        <Suspense fallback={<LoadingState />}>
          <Comparison left={first} right={second} />
        </Suspense>
      ) : (
        <EmptyState
          title="See the bigger picture"
          description="Choose two repositories to compare their communities, technology, and activity."
        />
      )}
    </div>
  );
}

type MetricRow = {
  label: string;
  left: string;
  right: string;
  leftNumber?: number;
  rightNumber?: number;
};

function numericMetric(label: string, left: number, right: number): MetricRow {
  return {
    label,
    left: formatNumber(left),
    right: formatNumber(right),
    leftNumber: left,
    rightNumber: right,
  };
}

function RepositoryPanel({ repository }: { repository: Repository }) {
  return (
    <article className="panel compare-repository-card">
      <div className="flex items-start justify-between gap-3">
        <img
          src={repository.owner.avatar_url}
          alt={`${repository.owner.login} avatar`}
          className="repository-avatar h-11 w-11"
        />
        <SaveButton repository={repository} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h2 className="repo-slug break-words text-sm font-semibold">{repository.full_name}</h2>
        {repository.archived && (
          <span className="archive-badge">
            <Archive className="h-3 w-3" /> Archived
          </span>
        )}
      </div>
      <p className="mt-3 line-clamp-2 min-h-10 text-xs leading-5 text-muted-foreground">
        {repository.description ?? "No description provided."}
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Language name={repository.language} />
        <ExternalButton href={repository.html_url}>GitHub</ExternalButton>
      </div>
    </article>
  );
}

function Comparison({ left, right }: { left: string; right: string }) {
  const { data: first, refetch: reloadLeft } = useSuspenseQuery(repositoryQuery(left));
  const { data: second, refetch: reloadRight } = useSuspenseQuery(repositoryQuery(right));
  if (first.error !== null)
    return <ErrorNotice message={`${left}: ${first.error}`} onRetry={() => void reloadLeft()} />;
  if (second.error !== null)
    return <ErrorNotice message={`${right}: ${second.error}`} onRetry={() => void reloadRight()} />;
  const a = first.data;
  const b = second.data;
  const rows: MetricRow[] = [
    numericMetric("Stars", a.stargazers_count, b.stargazers_count),
    numericMetric("Forks", a.forks_count, b.forks_count),
    numericMetric("Watchers", a.watchers_count, b.watchers_count),
    numericMetric("Open issues & PRs", a.open_issues_count, b.open_issues_count),
    {
      label: "Primary language",
      left: a.language ?? "Not specified",
      right: b.language ?? "Not specified",
    },
    {
      label: "License",
      left: a.license?.spdx_id ?? "Not specified",
      right: b.license?.spdx_id ?? "Not specified",
    },
    {
      label: "Status",
      left: a.archived ? "Archived" : "Active",
      right: b.archived ? "Archived" : "Active",
    },
    {
      label: "Created",
      left: dateLabel(a.created_at),
      right: dateLabel(b.created_at),
    },
    {
      label: "Last updated",
      left: dateLabel(a.updated_at),
      right: dateLabel(b.updated_at),
    },
    {
      label: "Last push",
      left: dateLabel(a.pushed_at),
      right: dateLabel(b.pushed_at),
    },
  ];

  return (
    <>
      <div className="compare-repository-grid mb-5">
        <RepositoryPanel repository={a} />
        <RepositoryPanel repository={b} />
      </div>
      <section className="panel mb-5 overflow-hidden">
        <div className="panel-header">
          <div>
            <h2 className="section-title">Metric comparison</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Differences describe scale, not software quality.
            </p>
          </div>
          <GitCompareArrows className="h-4 w-4 text-info" />
        </div>
        <div className="comparison-table" aria-label="Repository metric comparison">
          <div className="comparison-grid">
            <div className="flex items-center text-[11px] text-muted-foreground">Metric</div>
            <div className="repo-slug flex items-center text-[10px] text-muted-foreground">
              {a.full_name}
            </div>
            <div className="repo-slug flex items-center text-[10px] text-muted-foreground">
              {b.full_name}
            </div>
            {rows.map((row) => (
              <CompareRow key={row.label} row={row} />
            ))}
          </div>
        </div>
      </section>
      <Suspense fallback={<LoadingState />}>
        <ComparisonExtra left={left} right={right} />
      </Suspense>
    </>
  );
}

function CompareRow({ row }: { row: MetricRow }) {
  const { leftNumber, rightNumber } = row;
  const leftDifference =
    leftNumber !== undefined && rightNumber !== undefined ? leftNumber - rightNumber : null;
  return (
    <>
      <div className="text-[11px] text-muted-foreground">{row.label}</div>
      {[row.left, row.right].map((value, index) => {
        const difference =
          leftDifference === null ? null : index === 0 ? leftDifference : -leftDifference;
        return (
          <div key={index}>
            <div className="metric-value">{value}</div>
            {difference !== null && (
              <span
                className="metric-delta"
                title="Numerical difference relative to the other repository"
              >
                {formatDifference(difference)}
              </span>
            )}
          </div>
        );
      })}
    </>
  );
}

function ComparisonExtra({ left, right }: { left: string; right: string }) {
  const { data: langsA, refetch: reloadA } = useSuspenseQuery(languagesQuery(left));
  const { data: langsB, refetch: reloadB } = useSuspenseQuery(languagesQuery(right));
  const [showContributors, setShowContributors] = useState(false);
  const peopleA = useQuery({
    ...contributorsQuery(left),
    enabled: showContributors,
  });
  const peopleB = useQuery({
    ...contributorsQuery(right),
    enabled: showContributors,
  });

  return (
    <>
      <section className="panel mb-5 overflow-hidden">
        <div className="panel-header">
          <div>
            <h2 className="section-title">Language distribution</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Share of code bytes reported by GitHub
            </p>
          </div>
        </div>
        <div className="grid gap-6 p-5 md:grid-cols-2">
          {[
            { result: langsA, name: left, reload: reloadA },
            { result: langsB, name: right, reload: reloadB },
          ].map(({ result, name, reload }) => (
            <div key={name} className="min-w-0">
              <p className="repo-slug mb-5 text-[10px] text-muted-foreground">{name}</p>
              {result.error !== null ? (
                <ErrorNotice message={result.error} onRetry={() => void reload()} />
              ) : (
                <LanguageChart data={result.data} />
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="panel-header">
          <div>
            <h2 className="section-title">Contributor preview</h2>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Loaded only when requested to conserve public API requests
            </p>
          </div>
          <Users className="h-4 w-4 text-muted-foreground" />
        </div>
        {!showContributors ? (
          <div className="flex flex-col items-center px-5 py-9 text-center">
            <p className="max-w-md text-xs leading-5 text-muted-foreground">
              Fetch the first page of public contributors for both repositories.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setShowContributors(true)}
            >
              <Users /> Load contributor previews
            </Button>
          </div>
        ) : (
          <div className="grid gap-6 p-5 md:grid-cols-2">
            {[
              { result: peopleA, name: left },
              { result: peopleB, name: right },
            ].map(({ result, name }) => (
              <div key={name} className="min-w-0">
                <p className="repo-slug mb-4 text-[10px] text-muted-foreground">{name}</p>
                {result.isPending ? (
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <LoaderCircle className="h-4 w-4 animate-spin" /> Loading contributors…
                  </p>
                ) : !result.data || result.data.error !== null ? (
                  <ErrorNotice
                    message={result.data?.error ?? "Contributors could not be loaded."}
                    onRetry={() => void result.refetch()}
                  />
                ) : (
                  <>
                    <div className="flex flex-wrap gap-2">
                      {result.data.data.slice(0, 10).map((person) => (
                        <a
                          key={person.id}
                          href={person.html_url}
                          title={`${person.login}: ${person.contributions} contributions`}
                          aria-label={`View ${person.login} on GitHub, ${person.contributions} contributions`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={person.avatar_url}
                            alt=""
                            className="h-8 w-8 rounded-md border border-border"
                          />
                        </a>
                      ))}
                    </div>
                    <p className="mt-3 text-[10px] text-muted-foreground">
                      {result.data.data.length}
                      {result.data.data.length === 20 ? "+" : ""} public contributor profiles
                    </p>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
