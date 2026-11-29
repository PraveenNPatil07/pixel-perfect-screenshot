import { createServerFn } from "@tanstack/react-start";
import { githubOperationSchema } from "./github-operations";

/** Same-origin gateway to the allowlisted GitHub operations; the token never leaves the server. */
export const fetchGithub = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => githubOperationSchema.parse(input))
  .handler(async ({ data }) => {
    const { runGithubOperation, allowClient } = await import("./github-api.server");
    const { getRequestIP } = await import("@tanstack/react-start/server");
    const client = getRequestIP({ xForwardedFor: true }) ?? "unknown";
    if (!allowClient(client)) {
      return {
        data: null,
        error: "Too many requests from this connection. Please wait a minute and try again.",
      };
    }
    const result = await runGithubOperation(data, { token: process.env["GITHUB_TOKEN"] });
    return result as { data: unknown; error: null } | { data: null; error: string };
  });
