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

/**
 * Minimal Jira Server REST client (Node built-ins only). In dry-run mode,
 * reads still happen and writes are logged instead of sent.
 */

export class JiraError extends Error {
  /**
   * @param {string} message
   * @param {number} [status]
   */
  constructor(message, status) {
    super(message);
    this.name = "JiraError";
    this.status = status;
  }
}

/**
 * @typedef {object} Ticket
 * @property {string} key
 * @property {string} project
 * @property {string} issueType
 * @property {string} status
 * @property {string[]} fixVersions
 */

/**
 * @typedef {object} JiraVersion
 * @property {string} id
 * @property {string} name
 * @property {boolean} released
 */

/**
 * @param {{ baseUrl: string, token: string, dryRun?: boolean, log?: (message: string) => void, fetchImpl?: typeof fetch }} options
 */
export const createJiraClient = ({
  baseUrl,
  token,
  dryRun = false,
  log = console.log,
  fetchImpl = fetch,
}) => {
  /**
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   * @returns {Promise<{ status: number, data: any }>}
   */
  const send = async (method, path, body) => {
    let response;
    try {
      response = await fetchImpl(`${baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        // Off the corporate network Jira redirects to a sign-in page.
        redirect: "manual",
      });
    } catch (error) {
      throw new JiraError(
        `Jira can't be reached (${method} ${path}): ${/** @type {Error} */ (error).message}`,
      );
    }
    if (response.status >= 300 && response.status < 400) {
      throw new JiraError(
        `Jira can't be reached (${method} ${path}): redirected to sign-in`,
        response.status,
      );
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = text;
      }
    }
    return { status: response.status, data };
  };

  /**
   * @param {string} method
   * @param {string} path
   * @param {unknown} [body]
   */
  const request = async (method, path, body) => {
    if (dryRun && method !== "GET") {
      log(
        `[dry-run] ${method} ${path}${body === undefined ? "" : ` ${JSON.stringify(body)}`}`,
      );
      return null;
    }
    const { status, data } = await send(method, path, body);
    if (status < 200 || status >= 300) {
      throw new JiraError(
        `Jira ${method} ${path} failed: ${status} ${
          typeof data === "string" ? data : JSON.stringify(data)
        }`.slice(0, 1000),
        status,
      );
    }
    return data;
  };

  /** @param {string} key */
  const issuePath = (key) => `/rest/api/2/issue/${encodeURIComponent(key)}`;

  /** @type {Map<string, JiraVersion[]>} */
  const versionCache = new Map();

  /**
   * All versions of a project, cached for the life of the client.
   * @param {string} project
   * @returns {Promise<JiraVersion[]>}
   */
  const getVersions = async (project) => {
    if (!versionCache.has(project)) {
      const data = await request(
        "GET",
        `/rest/api/2/project/${encodeURIComponent(project)}/versions`,
      );
      versionCache.set(
        project,
        (data ?? []).map((/** @type {any} */ v) => ({
          id: v.id,
          name: v.name,
          released: Boolean(v.released),
        })),
      );
    }
    return /** @type {JiraVersion[]} */ (versionCache.get(project));
  };

  return {
    dryRun,

    /**
     * @param {string} key
     * @returns {Promise<Ticket | null>} null when the ticket doesn't exist or can't be read
     */
    async getTicket(key) {
      const { status, data } = await send(
        "GET",
        `${issuePath(key)}?fields=status,fixVersions,issuetype,project`,
      );
      if (status === 404 || status === 403) return null;
      if (status < 200 || status >= 300) {
        throw new JiraError(`Jira GET ${key} failed: ${status}`, status);
      }
      return {
        key: data.key,
        project: data.fields.project.key,
        issueType: data.fields.issuetype.name,
        status: data.fields.status.name,
        fixVersions: (data.fields.fixVersions ?? []).map(
          (/** @type {{ name: string }} */ v) => v.name,
        ),
      };
    },

    /**
     * @param {string} key
     * @returns {Promise<Array<{ id: string, name: string, to: { name: string }, fields?: Record<string, unknown> }>>}
     */
    async getTransitions(key) {
      const data = await request(
        "GET",
        `${issuePath(key)}/transitions?expand=transitions.fields`,
      );
      return data?.transitions ?? [];
    },

    /**
     * @param {string} key
     * @param {string} transitionId
     * @param {Record<string, unknown>} [fields]
     */
    async transition(key, transitionId, fields) {
      await request("POST", `${issuePath(key)}/transitions`, {
        transition: { id: transitionId },
        ...(fields ? { fields } : {}),
      });
    },

    /**
     * @param {string} key
     * @returns {Promise<Array<{ globalId?: string, object: { url: string, title?: string, status?: { resolved?: boolean } } }>>}
     */
    async getRemoteLinks(key) {
      return (await request("GET", `${issuePath(key)}/remotelink`)) ?? [];
    },

    /**
     * Creates or updates the remote link with the same globalId.
     * @param {string} key
     * @param {{ globalId: string, relationship?: string, object: Record<string, unknown> }} link
     */
    async upsertRemoteLink(key, link) {
      await request("POST", `${issuePath(key)}/remotelink`, link);
    },

    /**
     * @param {string} key
     * @param {string} globalId
     */
    async deleteRemoteLink(key, globalId) {
      await request(
        "DELETE",
        `${issuePath(key)}/remotelink?globalId=${encodeURIComponent(globalId)}`,
      );
    },

    /**
     * @param {string} key
     * @param {{ add?: string[], remove?: string[] }} changes
     */
    async updateFixVersions(key, { add = [], remove = [] }) {
      await request("PUT", issuePath(key), {
        update: {
          fixVersions: [
            ...remove.map((name) => ({ remove: { name } })),
            ...add.map((name) => ({ add: { name } })),
          ],
        },
      });
    },

    getVersions,

    /**
     * @param {string} project
     * @param {string} name
     * @param {{ released?: boolean, releaseDate?: string }} [options]
     * @returns {Promise<JiraVersion>}
     */
    async createVersion(project, name, { released = false, releaseDate } = {}) {
      const data = await request("POST", "/rest/api/2/version", {
        name,
        project,
        released,
        ...(releaseDate ? { releaseDate } : {}),
      });
      const version = {
        id: data?.id ?? `dry-run:${name}`,
        name,
        released,
      };
      (await getVersions(project)).push(version);
      return version;
    },

    /**
     * @param {JiraVersion} version
     * @param {{ name?: string, released?: boolean, releaseDate?: string }} fields
     */
    async updateVersion(version, fields) {
      await request(
        "PUT",
        `/rest/api/2/version/${encodeURIComponent(version.id)}`,
        fields,
      );
      Object.assign(version, {
        ...(fields.name ? { name: fields.name } : {}),
        ...(fields.released !== undefined ? { released: fields.released } : {}),
      });
    },
  };
};

/** @typedef {ReturnType<typeof createJiraClient>} JiraClient */
