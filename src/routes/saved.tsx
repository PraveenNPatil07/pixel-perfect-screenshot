import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Bookmark, HardDrive } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  IssueCard,
  LoadingState,
  PageHeading,
  RepoCard,
} from "@/components/reposcope-ui";
import { pageHead, validateSearch } from "@/lib/github";
import { useSaved } from "@/lib/saved";

export const Route = createFileRoute("/saved")({
  validateSearch,
  head: () =>
    pageHead(
      "Saved items",
      "Your locally bookmarked GitHub repositories and open-source contribution opportunities in one place.",
    ),
  component: Saved,
});

function Saved() {
  const { items, ready } = useSaved();
  const { q = "all" } = Route.useSearch();
  const navigate = useNavigate();
  const filtered = items.filter((item) => q === "all" || item.kind === q);
  const tabs = [
    { value: "all", label: "All items" },
    { value: "repository", label: "Repositories" },
    { value: "issue", label: "Issues" },
  ];

  return (
    <div className="page-enter">
      <PageHeading
        title="Your saved collection"
        subtitle="Keep promising projects and contribution opportunities close for your next session."
        eyebrow="Personal collection"
      >
        <span className="status-badge">
          <HardDrive className="h-3 w-3" /> {items.length} saved · On this device
        </span>
      </PageHeading>

      <div className="saved-tabs" aria-label="Filter saved items">
        {tabs.map((tab) => (
          <Button
            key={tab.value}
            variant={q === tab.value ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={q === tab.value}
            onClick={() => void navigate({ to: "/saved", search: { q: tab.value } })}
          >
            {tab.label}
            <span className="font-mono text-[9px] text-muted-foreground">
              {items.filter((item) => tab.value === "all" || item.kind === tab.value).length}
            </span>
          </Button>
        ))}
      </div>

      {!ready ? (
        <LoadingState />
      ) : filtered.length ? (
        <div className="search-results-grid">
          {filtered.map((item) =>
            item.repository ? (
              <RepoCard key={item.id} repository={item.repository} />
            ) : item.issue ? (
              <IssueCard key={item.id} issue={item.issue} />
            ) : null,
          )}
        </div>
      ) : (
        <EmptyState
          title={items.length ? "Nothing in this view yet" : "Your next great find belongs here"}
          description={
            items.length
              ? "Choose another collection filter, or save something new while exploring."
              : "Save a repository or issue while exploring, and come back when you’re ready."
          }
        >
          <Button asChild>
            <Link to={q === "issue" ? "/discovery" : "/explorer"}>
              {q === "issue" ? "Discover issues" : "Explore repositories"}
              <ArrowRight />
            </Link>
          </Button>
        </EmptyState>
      )}

      <div className="mt-7 flex items-center gap-2 text-[10px] text-muted-foreground">
        <Bookmark className="h-3.5 w-3.5" />
        Bookmarks stay in this browser and never require a GitHub account.
      </div>
    </div>
  );
}
