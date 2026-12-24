# GitLab MCP

The gateway discovers this MCP automatically from `mcp.json`.

Set `url`, `token`, and `username` in the local `config.json`. This file is
ignored by Git. Use a GitLab access token with the `read_api` scope for the
provided read-only tools. The configured username is checked against the
account returned by GitLab's `/user` endpoint.

Enter credentials directly in the local file; do not paste tokens into chat
or source files. Revoke and replace any token that has been disclosed.

Available tools: test the connection, list/search accessible projects, inspect
a project, list project issues, merge requests, and pipelines, and retrieve an
issue or merge request by IID.

The URL may be the GitLab host (for example `https://gitlab.example.com`) or
an API base URL ending in `/api/v4`.
