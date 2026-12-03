/*
Copyright 2026 Adobe. All rights reserved.
This file is licensed to you under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License. You may obtain a copy
of the License at http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under
the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR REPRESENTATIONS
OF ANY KIND, either express or implied. See the License for the specific language
governing permissions and limitations under the License.
*/

// @ts-check

/* eslint-disable no-await-in-loop -- Jira and GitHub calls run one at a time on purpose: transitions must happen in order, and it keeps the request rate low. */

/**
 * Minimal GitHub REST client (Node built-ins only). In dry-run mode, reads
 * still happen and writes are logged instead of sent.
 */

/**
 * @param {{ token: string, repository: string, apiUrl?: string, dryRun?: boolean, log?: (message: string) => void, fetchImpl?: typeof fetch }} options
 */
export const createGithubClient = ({
  token,
  repository,
  apiUrl = "https://api.github.com",
  dryRun = false,
  log = console.log,
  fetchImpl = fetch,
}) => {
  /**
   * @param {string} method
   * @param {string} url absolute URL or path under the API root
   * @param {unknown} [body]
   * @returns {Promise<{ status: number, data: any, headers: Headers }>}
   */
  const send = async (method, url, body) => {
    const response = await fetchImpl(
      url.startsWith("http") ? url : `${apiUrl}${url}`,
      {
        method,
        headers: {
          Accept: "application/vnd.github+json",
          Authorization: `Bearer ${token}`,
          "X-GitHub-Api-Version": "2022-11-28",
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { status: response.status, data, headers: response.headers };
  };

  /**
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   */
  const request = async (method, path, body) => {
    if (dryRun && method !== "GET") {
      const detail =
        body && typeof body === "object" && "body" in body
          ? `\n${/** @type {{ body: string }} */ (body).body}`
          : body === undefined
            ? ""
            : ` ${JSON.stringify(body)}`;
      log(`[dry-run] GitHub ${method} ${path}${detail}`);
      return null;
    }
    const { status, data } = await send(method, path, body);
    if (status < 200 || status >= 300) {
      throw new Error(
        `GitHub ${method} ${path} failed: ${status} ${JSON.stringify(data)}`.slice(
          0,
          1000,
        ),
      );
    }
    return data;
  };

  /**
   * @param {string} path
   * @returns {Promise<any | null>} null on 404 or 410
   */
  const getOrNull = async (path) => {
    const { status, data } = await send("GET", path);
    if (status === 404 || status === 410) return null;
    if (status < 200 || status >= 300) {
      throw new Error(`GitHub GET ${path} failed: ${status}`);
    }
    return data;
  };

  /**
   * @param {string} path
   * @returns {Promise<any[]>}
   */
  const getAllPages = async (path) => {
    const items = [];
    /** @type {string | null} */
    let next = `${path}${path.includes("?") ? "&" : "?"}per_page=100`;
    while (next) {
      const { status, data, headers } = await send("GET", next);
      if (status < 200 || status >= 300) {
        throw new Error(`GitHub GET ${next} failed: ${status}`);
      }
      items.push(...data);
      const link = headers.get("link") ?? "";
      next = link.match(/<([^>]+)>;\s*rel="next"/)?.[1] ?? null;
    }
    return items;
  };

  const repo = `/repos/${repository}`;

  return {
    repository,

    /** @param {number} number */
    getPull: (number) => request("GET", `${repo}/pulls/${number}`),

    /** @param {number} number */
    getPullOrNull: (number) => getOrNull(`${repo}/pulls/${number}`),

    listOpenPulls: () => getAllPages(`${repo}/pulls?state=open`),

    /**
     * PRs associated with a commit (for a landed PR, its landing commit).
     * @param {string} sha
     */
    listPullsForCommit: (sha) => request("GET", `${repo}/commits/${sha}/pulls`),

    /** @param {number} number */
    listPullFiles: (number) => getAllPages(`${repo}/pulls/${number}/files`),

    /**
     * @param {string} path
     * @param {string} ref
     * @returns {Promise<string | null>}
     */
    async getFileContent(path, ref) {
      const data = await getOrNull(
        `${repo}/contents/${path
          .split("/")
          .map(encodeURIComponent)
          .join("/")}?ref=${encodeURIComponent(ref)}`,
      );
      if (!data || typeof data.content !== "string") return null;
      return Buffer.from(data.content, "base64").toString("utf8");
    },

    /** @param {number} number */
    getIssue: (number) => getOrNull(`${repo}/issues/${number}`),

    /** @param {number} number */
    listIssueComments: (number) =>
      getAllPages(`${repo}/issues/${number}/comments`),

    /**
     * @param {number} number
     * @param {string} body
     */
    createComment: (number, body) =>
      request("POST", `${repo}/issues/${number}/comments`, { body }),

    /**
     * @param {number} commentId
     * @param {string} body
     */
    updateComment: (commentId, body) =>
      request("PATCH", `${repo}/issues/comments/${commentId}`, { body }),

    /**
     * @param {{ name: string, headSha: string, conclusion: string, title: string, summary: string }} check
     */
    createCheckRun: ({ name, headSha, conclusion, title, summary }) =>
      request("POST", `${repo}/check-runs`, {
        name,
        head_sha: headSha,
        status: "completed",
        conclusion,
        completed_at: new Date().toISOString(),
        output: { title, summary },
      }),
  };
};

/** @typedef {ReturnType<typeof createGithubClient>} GithubClient */
