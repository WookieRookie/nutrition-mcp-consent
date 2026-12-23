# nutrition-mcp-consent

The OAuth consent page for the `nutrition-mcp` MCP server (private repo:
github.com/WookieRookie/nutrition). Lives here, not in the Edge Function,
because Supabase Edge Functions on the free plan force-rewrite `text/html`
responses to `text/plain` with a locked-down CSP -- HTML can only be served
from a custom domain, which needs a paid plan. This is a static page (client
-side supabase-js only, no server logic), so any static host works; GitHub
Pages was chosen to avoid a new external account.

Contains no secrets. The embedded key is the project's publishable key, which
is meant to be public.

Test, with no dependencies: `node --test`.
