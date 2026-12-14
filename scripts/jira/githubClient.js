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
 * Minimal GitHub REST client (Node built-ins only), used only on
 * GitHub-hosted runners. Its one write posts Ticket check.
 */

/**
 * @param {{ token: string, repository: string, apiUrl?: string, fetchImpl?: typeof fetch }} options
 */
export const createGithubClient = ({
  token,
  repository,
  apiUrl = "https://api.github.com",
  fetchImpl = fetch,
}) => {
  /**
   * @param {string} url absolute URL or path under the API root
   * @param {{ method?: string, body?: unknown }} [options]
   * @returns {Promise<{ status: number, data: any, headers: Headers }>}
   */
  const send = async (url, { method = "GET", body } = {}) => {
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
   * @param {string} path
   * @param {{ method?: string, body?: unknown }} [options]
   * @returns {Promise<any>}
   */
  const request = async (path, options = {}) => {
    const { status, data } = await send(path, options);
    if (status < 200 || status >= 300) {
      throw new Error(
        `GitHub ${options.method ?? "GET"} ${path} failed: ${status} ${JSON.stringify(data)}`.slice(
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
    const { status, data } = await send(path);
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
      const { status, data, headers } = await send(next);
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
    getPull: (number) => request(`${repo}/pulls/${number}`),

    /** @param {number} number */
    getPullOrNull: (number) => getOrNull(`${repo}/pulls/${number}`),

    /**
     * PRs associated with a commit (for a landed PR, its landing commit).
     * @param {string} sha
     */
    listPullsForCommit: (sha) => request(`${repo}/commits/${sha}/pulls`),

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

    /**
     * The PR's conversation comments, oldest first.
     * @param {number} number
     */
    listIssueComments: (number) =>
      getAllPages(`${repo}/issues/${number}/comments`),

    /**
     * A user's permission on the repository: "admin", "write", "read", or
     * "none" (maintain counts as write, triage as read).
     * @param {string} username
     * @returns {Promise<string>}
     */
    async getPermission(username) {
      const data = await getOrNull(
        `${repo}/collaborators/${encodeURIComponent(username)}/permission`,
      );
      return typeof data?.permission === "string" ? data.permission : "none";
    },

    /**
     * @param {{ name: string, headSha: string, conclusion: string, title: string, summary: string }} check
     */
    createCheckRun: ({ name, headSha, conclusion, title, summary }) =>
      request(`${repo}/check-runs`, {
        method: "POST",
        body: {
          name,
          head_sha: headSha,
          status: "completed",
          conclusion,
          completed_at: new Date().toISOString(),
          output: { title, summary },
        },
      }),
  };
};

/** @typedef {ReturnType<typeof createGithubClient>} GithubClient */
