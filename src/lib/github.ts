import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

export interface Owner {
  login: string;
  avatar_url: string;
  html_url: string;
}
export interface Repository {
  id: number;
  name: string;
  full_name: string;
  description: string | null;
  html_url: string;
  owner: Owner;
  stargazers_count: number;
  forks_count: number;
  subscribers_count?: number;
  watchers_count: number;
  open_issues_count: number;
  language: string | null;
  topics?: string[];
  license: { name: string; spdx_id: string } | null;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  homepage?: string | null;
  default_branch: string;
  archived: boolean;
}
export interface Issue {
  id: number;
  number: number;
  title: string;
  body: string | null;
  html_url: string;
  repository_url: string;
  labels: { name: string; color: string }[];
  user: Owner;
  created_at: string;
  comments: number;
}
export interface Developer extends Owner {
  name: string | null;
  bio: string | null;
  location: string | null;
  blog: string;
  company: string | null;
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
}
export interface Commit {
  sha: string;
  html_url: string;
  commit: { message: string; author: { name: string; date: string } };
  author: Owner | null;
}
export interface Contributor extends Owner {
  id: number;
  contributions: number;
}
export interface SearchResult<T> {
  total_count: number;
  incomplete_results: boolean;
  items: T[];
}
export type ApiResult<T> = { data: T; error: null } | { data: null; error: string };

export const searchSchema = z.object({
  q: z.string().optional(),
  page: z.coerce.number().int().min(1).max(100).optional(),
  language: z.string().optional(),
  label: z.enum(["good first issue", "help wanted", "all"]).optional(),
  repo: z.string().optional(),
  left: z.string().optional(),
  right: z.string().optional(),
});
export type SearchParams = z.output<typeof searchSchema>;
export function validateSearch(input: unknown): SearchParams {
  return searchSchema.parse(input);
}

export function parseRepository(value: string): string | null {
  const cleaned = value
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\/$/, "")
    .replace(/\.git$/, "");
  return /^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(cleaned) ? cleaned : null;
}
export function formatNumber(value: number) {
  return Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
export function formatDifference(value: number) {
  if (value === 0) return "Equal";
  return `${value > 0 ? "+" : "−"}${formatNumber(Math.abs(value))}`;
}
export function dateLabel(value: string) {
  return new Date(value).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function issueRepo(issue: Issue) {
  return issue.repository_url.split("/repos/")[1] ?? "";
}
export const languages = [
  "TypeScript",
  "JavaScript",
  "Python",
  "Rust",
  "Go",
  "Java",
  "C++",
  "Ruby",
];

async function github<T>(path: string, signal?: AbortSignal): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`https://api.github.com/${path}`, {
      headers: { Accept: "application/vnd.github+json" },
      ...(signal ? { signal } : {}),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (response.status === 403 || response.status === 429) {
        const reset = response.headers.get("x-ratelimit-reset");
        const until = reset
          ? new Date(Number(reset) * 1000).toLocaleTimeString("en", {
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "UTC",
            }) + " UTC"
          : "a little later";
        return {
          data: null,
          error: `GitHub’s public request limit has been reached. Please try again at ${until}.`,
        };
      }
      return {
        data: null,
        error:
          response.status === 404
            ? "Not found on GitHub. Check the name and try again."
            : `GitHub returned ${response.status}: ${payload.message ?? "Please try again."}`,
      };
    }
    return { data: (await response.json()) as T, error: null };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw error;
    return {
      data: null,
      error: "Could not connect to GitHub. Check your connection and try again.",
    };
  }
}
const settings = {
  staleTime: 5 * 60 * 1000,
  gcTime: 30 * 60 * 1000,
  retry: false as const,
  refetchOnWindowFocus: false,
};
export const repositoriesQuery = (q: string, page = 1, sort = "stars") =>
  queryOptions({
    queryKey: ["repositories", q, page, sort],
    queryFn: ({ signal }) =>
      github<SearchResult<Repository>>(
        `search/repositories?${new URLSearchParams({ q, page: String(page), per_page: "12", sort, order: "desc" })}`,
        signal,
      ),
    ...settings,
  });
export const repositoryQuery = (name: string) =>
  queryOptions({
    queryKey: ["repository", name],
    queryFn: ({ signal }) => github<Repository>(`repos/${name}`, signal),
    ...settings,
  });
export const languagesQuery = (name: string) =>
  queryOptions({
    queryKey: ["languages", name],
    queryFn: ({ signal }) => github<Record<string, number>>(`repos/${name}/languages`, signal),
    ...settings,
  });
export const commitsQuery = (name: string) =>
  queryOptions({
    queryKey: ["commits", name],
    queryFn: ({ signal }) => github<Commit[]>(`repos/${name}/commits?per_page=8`, signal),
    ...settings,
  });
export const contributorsQuery = (name: string, page = 1) =>
  queryOptions({
    queryKey: ["contributors", name, page],
    queryFn: ({ signal }) =>
      github<Contributor[]>(`repos/${name}/contributors?per_page=20&page=${page}`, signal),
    ...settings,
  });
export const issuesQuery = (q: string, page = 1) =>
  queryOptions({
    queryKey: ["issues", q, page],
    queryFn: ({ signal }) =>
      github<SearchResult<Issue>>(
        `search/issues?${new URLSearchParams({ q: `is:issue is:open ${q}`, per_page: "12", page: String(page), sort: "updated", order: "desc" })}`,
        signal,
      ),
    ...settings,
  });
export const developerQuery = (name: string) =>
  queryOptions({
    queryKey: ["developer", name],
    queryFn: ({ signal }) => github<Developer>(`users/${encodeURIComponent(name)}`, signal),
    ...settings,
  });
export const developerReposQuery = (name: string, page = 1) =>
  queryOptions({
    queryKey: ["developer-repos", name, page],
    queryFn: ({ signal }) =>
      github<Repository[]>(
        `users/${encodeURIComponent(name)}/repos?per_page=12&sort=pushed&page=${page}`,
        signal,
      ),
    ...settings,
  });
export const developerEventsQuery = (name: string) =>
  queryOptions({
    queryKey: ["developer-events", name],
    queryFn: ({ signal }) =>
      github<{ id: string; type: string; repo: { name: string }; created_at: string }[]>(
        `users/${encodeURIComponent(name)}/events/public?per_page=10`,
        signal,
      ),
    ...settings,
  });
export function trendingSearch() {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - 7);
  return `stars:>1000 archived:false pushed:>${date.toISOString().slice(0, 10)}`;
}
export const pageHead = (title: string, description: string) => ({
  meta: [
    { title: `${title} · RepoScope` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} · RepoScope` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ],
});
