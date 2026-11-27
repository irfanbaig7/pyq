# Papertrail

Papertrail turns a government exam PDF into a source-linked analysis and a timed practice session. Uploading is the only required student action. The worker attempts to identify the exam and paper details, reads the PDF in overlapping page batches, and labels anything it cannot confidently identify.

## Run locally

Use Node.js 22.22 or newer and npm.

```sh
npm ci
npm run dev
```

Open `http://localhost:3000`. Without service configuration, the workspace opens with clearly labelled illustrative questions. You can test the dashboard, filters, related questions and timed practice in this mode. Demo attempts reset on reload.

## Enable live analysis

1. Create a Supabase project and apply the SQL migration in `supabase/migrations`. Enable anonymous sign-ins in Supabase Auth. The guest session and private library are tied to the current browser.
2. Copy `.env.example` to `.env.local`. Set the Supabase URL, publishable key, service-role key, Trigger.dev secret key and project ref. Keep keys in environment settings.
3. Create a Trigger.dev project. Set `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY` and any model overrides in the Trigger.dev worker environment. For local jobs, run `npm run jobs:dev -- --env-file .env.local` in another terminal. For deployment, run `npm run jobs:deploy -- --env-file .env.local` against the intended Trigger.dev project and configure the web variables on the Next.js host.
4. Optionally set `OPENAI_REFERENCE_MODEL` to a Responses API model with web search support. Set `REFERENCE_DOMAINS` to a comma-separated list of trusted domains to override the built-in list. Source search uses exam metadata and flagged topic labels.

## How it works

- Next.js and TypeScript serve the workspace. Tailwind CSS, Radix-based UI primitives, Recharts and PDF.js handle the interface.
- Supabase Auth and row-level security isolate each library. Supabase Storage keeps PDF files private. The UI opens short-lived signed source links.
- Trigger.dev processes PDFs asynchronously. The OpenAI PDF input supplies text and page images, including for scans. Files are limited to 20 MB and 150 pages. Encrypted or unreadable PDFs may fail. Page references stay connected to the original upload.
- PostgreSQL aggregates topics, framing and difficulty trends. Related-question retrieval combines pgvector similarity and text search over the user's own library.
- An explicit key in the uploaded document can be matched by item and section. External reference links do not automatically verify individual answers. Suggestions, effort estimates and syllabus-review candidates are labelled accordingly. Actual speed and accuracy come from timed attempts.

## Checks

```sh
npm run check
npm run build
```

Before a public rollout, test digital and scanned papers in the target languages with the live worker and enable deployment-level abuse controls and billing alerts for guest uploads.
