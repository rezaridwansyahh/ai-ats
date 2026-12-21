# Cookie Checker (browser extension)

[Plasmo](https://docs.plasmo.com/) extension that saves a recruiter's LinkedIn session cookies to Myralix, so LinkedIn RPA can reuse the session instead of logging in again.

How it works:
1. The user logs in to the Myralix portal once; the backend sets the `ats_token` cookie.
2. The popup lists the user's LinkedIn job accounts (`GET /account?platform=linkedin`) using that token.
3. The background script reads the LinkedIn cookies and posts them to `POST /cookies/save`.
4. On `linkedin.com`, a content script (`src/contents/plasmo.ts`) relays `ATS_FRONTEND` window messages from the portal to the extension and answers with `ATS_EXTENSION` messages.

## Setup

```bash
cp .env.example .env    # PLASMO_PUBLIC_API_URL — leave unset for http://localhost:3000/api
pnpm install            # or npm install
pnpm dev                # load build/chrome-mv3-dev as an unpacked extension
pnpm dev:firefox        # Firefox MV3
```

With `PLASMO_PUBLIC_API_URL` set, the extension calls `${PLASMO_PUBLIC_API_URL}/portal/api` and reads `ats_token` from that same host.

## Release

```bash
pnpm build      # production bundle in build/
pnpm package    # zip for the web stores
```

`.github/workflows/submit.yml` (manual trigger) submits the build to the stores. It is not part of `deploy.sh`.
