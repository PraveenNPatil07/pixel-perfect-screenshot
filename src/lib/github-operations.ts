import { z } from "zod";

/**
 * Client-safe allowlist of GitHub operations RepoScope may request.
 * The server maps each operation to a fixed GitHub REST path; no caller-supplied URL is ever fetched.
 */
const ownerPattern = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const repoNamePattern = /^[A-Za-z0-9_.-]{1,100}$/;

export const repositoryName = z
  .string()
  .trim()
  .max(140)
  .refine((value) => {
    const [owner, repo, extra] = value.split("/");
    return (
      extra === undefined &&
      owner !== undefined &&
      repo !== undefined &&
      ownerPattern.test(owner) &&
      repoNamePattern.test(repo) &&
      repo !== "." &&
      repo !== ".."
    );
  }, "Invalid repository name");

export const username = z.string().trim().regex(ownerPattern, "Invalid GitHub username");
const page = z.number().int().min(1).max(100).default(1);
const searchText = z.string().trim().min(1).max(256);

export const githubOperationSchema = z.discriminatedUnion("op", [
  z.object({
    op: z.literal("searchRepositories"),
    q: searchText,
    page,
    sort: z.enum(["stars", "forks", "updated"]).default("stars"),
  }),
  z.object({ op: z.literal("searchIssues"), q: z.string().trim().max(256), page }),
  z.object({ op: z.literal("repository"), repo: repositoryName }),
  z.object({ op: z.literal("languages"), repo: repositoryName }),
  z.object({ op: z.literal("commits"), repo: repositoryName }),
  z.object({ op: z.literal("contributors"), repo: repositoryName, page }),
  z.object({ op: z.literal("developer"), user: username }),
  z.object({ op: z.literal("developerRepos"), user: username, page }),
  z.object({ op: z.literal("developerEvents"), user: username }),
]);

export type GithubOperation = z.input<typeof githubOperationSchema>;
export type ParsedGithubOperation = z.output<typeof githubOperationSchema>;
