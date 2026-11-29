import type { ParsedGithubOperation } from "./github-operations";

/** Server-only GitHub REST client: allowlisted paths, timeouts, caching, deduplication and throttling. */
export type GithubResult<T> = { data: T; error: null } | { data: null; error: string };

const GITHUB_ORIGIN = "https://api.github.com";
const TIMEOUT_MS = 8_000;
const MAX_BODY_BYTES = 2_000_000;
const MAX_CACHE_ENTRIES = 300;

const MINUTE = 60_000;
const ttl: Record<ParsedGithubOperation["op"], number> = {
  searchRepositories: 5 * MINUTE,
  searchIssues: 5 * MINUTE,
  repository: 10 * MINUTE,
  languages: 60 * MINUTE,
  commits: 5 * MINUTE,
  contributors: 30 * MINUTE,
  developer: 30 * MINUTE,
  developerRepos: 10 * MINUTE,
  developerEvents: 5 * MINUTE,
};

/** Builds the fixed GitHub path for an already-validated operation. */
export function githubPath(op: ParsedGithubOperation): string {
  const enc = encodeURIComponent;
  const repo = (name: string) => name.split("/").map(enc).join("/");
  switch (op.op) {
    case "searchRepositories":
      return `/search/repositories?${new URLSearchParams({ q: op.q, page: String(op.page), per_page: "12", sort: op.sort, order: "desc" })}`;
    case "searchIssues":
      return `/search/issues?${new URLSearchParams({ q: `is:issue is:open ${op.q}`.trim(), page: String(op.page), per_page: "12", sort: "updated", order: "desc" })}`;
    case "repository":
      return `/repos/${repo(op.repo)}`;
    case "languages":
      return `/repos/${repo(op.repo)}/languages`;
    case "commits":
      return `/repos/${repo(op.repo)}/commits?per_page=8`;
    case "contributors":
      return `/repos/${repo(op.repo)}/contributors?per_page=20&page=${op.page}`;
    case "developer":
      return `/users/${enc(op.user)}`;
    case "developerRepos":
      return `/users/${enc(op.user)}/repos?per_page=12&sort=pushed&page=${op.page}`;
    case "developerEvents":
      return `/users/${enc(op.user)}/events/public?per_page=10`;
  }
}

interface CacheEntry {
  value: GithubResult<unknown>;
  expires: number;
}

/**
 * Process-local state. Each server instance has its own copy; it is bounded and lost on restart,
 * so it reduces repeat calls but is not a shared cache across instances.
 */
const cache = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<GithubResult<unknown>>>();
let blockedUntil = 0;

export function resetGithubState() {
  cache.clear();
  inFlight.clear();
  blockedUntil = 0;
}

function remember(key: string, value: GithubResult<unknown>, lifetime: number, now: number) {
  cache.delete(key);
  cache.set(key, { value, expires: now + lifetime });
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function resetLabel(epochMs: number) {
  return (
    new Date(epochMs).toLocaleTimeString("en", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }) + " UTC"
  );
}

function rateLimitMessage(until: number) {
  return `GitHub’s request limit has been reached. Please try again after ${resetLabel(until)}.`;
}

export interface GithubClientOptions {
  token?: string | undefined;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

async function request(
  path: string,
  { token, fetchImpl = fetch, now = Date.now }: GithubClientOptions,
): Promise<{ result: GithubResult<unknown>; cacheable: boolean }> {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "RepoScope",
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetchImpl(`${GITHUB_ORIGIN}${path}`, {
      headers,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: "follow",
    });
  } catch (error) {
    const timedOut =
      error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    return {
      cacheable: false,
      result: {
        data: null,
        error: timedOut
          ? "GitHub took too long to respond. Please try again in a moment."
          : "Could not reach GitHub. Please try again in a moment.",
      },
    };
  }

  const remaining = response.headers.get("x-ratelimit-remaining");
  const retryAfter = response.headers.get("retry-after");
  const reset = response.headers.get("x-ratelimit-reset");
  if (response.status === 429 || (response.status === 403 && (remaining === "0" || retryAfter))) {
    const until = retryAfter
      ? now() + Number(retryAfter) * 1000
      : reset
        ? Number(reset) * 1000
        : now() + MINUTE;
    blockedUntil = Math.max(blockedUntil, until);
    return { cacheable: false, result: { data: null, error: rateLimitMessage(until) } };
  }
  if (response.status === 404) {
    return {
      cacheable: true,
      result: { data: null, error: "Not found on GitHub. Check the name and try again." },
    };
  }
  if (response.status === 422) {
    return {
      cacheable: true,
      result: { data: null, error: "GitHub could not process this search. Try different terms." },
    };
  }
  if (response.status === 403) {
    return {
      cacheable: false,
      result: { data: null, error: "GitHub refused this request. Please try again later." },
    };
  }
  if (!response.ok) {
    return {
      cacheable: false,
      result: {
        data: null,
        error: "GitHub is temporarily unavailable. Please try again in a moment.",
      },
    };
  }

  const declared = Number(response.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) {
    return { cacheable: false, result: { data: null, error: "GitHub’s response was too large." } };
  }
  const text = await response.text();
  if (text.length > MAX_BODY_BYTES) {
    return { cacheable: false, result: { data: null, error: "GitHub’s response was too large." } };
  }
  if (text.trim() === "") return { cacheable: true, result: { data: [], error: null } };
  try {
    return { cacheable: true, result: { data: JSON.parse(text) as unknown, error: null } };
  } catch {
    return {
      cacheable: false,
      result: { data: null, error: "GitHub returned an unreadable response. Please try again." },
    };
  }
}

/** Runs one validated operation, serving fresh cache hits and sharing concurrent identical calls. */
export async function runGithubOperation(
  op: ParsedGithubOperation,
  options: GithubClientOptions = {},
): Promise<GithubResult<unknown>> {
  const now = options.now ?? Date.now;
  const path = githubPath(op);
  const hit = cache.get(path);
  if (hit && hit.expires > now()) return hit.value;
  if (blockedUntil > now()) {
    return hit ? hit.value : { data: null, error: rateLimitMessage(blockedUntil) };
  }
  const pending = inFlight.get(path);
  if (pending) return pending;

  const task = request(path, options)
    .then(({ result, cacheable }) => {
      if (cacheable) remember(path, result, ttl[op.op], now());
      // Serve stale data rather than an error when GitHub is unavailable.
      if (result.error !== null && !cacheable && hit) return hit.value;
      return result;
    })
    .finally(() => inFlight.delete(path));
  inFlight.set(path, task);
  return task;
}

/** Fixed-window per-client throttle (process-local, bounded). */
const WINDOW_MS = MINUTE;
const MAX_PER_WINDOW = 120;
const clients = new Map<string, { count: number; start: number }>();

export function allowClient(id: string, now = Date.now()): boolean {
  const entry = clients.get(id);
  if (!entry || now - entry.start >= WINDOW_MS) {
    clients.delete(id);
    clients.set(id, { count: 1, start: now });
    while (clients.size > 1_000) {
      const oldest = clients.keys().next().value;
      if (oldest === undefined) break;
      clients.delete(oldest);
    }
    return true;
  }
  entry.count += 1;
  return entry.count <= MAX_PER_WINDOW;
}

export function resetThrottle() {
  clients.clear();
}
