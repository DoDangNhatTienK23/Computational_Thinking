# BandCraft — IELTS Writing, Speaking and Listening practice

A web app that helps Vietnamese students practise IELTS on their own across three skills. Each skill is assessed in the way that suits the task, instead of sending everything to one language model.

| Skill | What the learner does | How it is assessed |
|-------|-----------------------|--------------------|
| **Writing** (Task 2) | Picks a prompt, writes with a timer and autosaved drafts, reads the report, does practice exercises and follows a weekly roadmap | A Mistral 7B model fine-tuned for essay scoring gives the band and reasons; Qwen3 4B screens the input and translates the feedback; Harper checks grammar offline. Every quotation is matched against the essay before it is shown |
| **Speaking** (Part 2) | Prepares for 60 seconds, records up to 120 seconds, reads the report and re-practises weak pronunciation segments | faster-whisper transcribes, Qwen3 4B assesses the content, Pronunciada analyses pronunciation on the audio. If evidence is missing, the system declines instead of guessing a band |
| **Listening** | Takes a test (practice or exam mode, all 40 questions or one part) with draft saving and a timer | **Deterministic** grading against the answer key on the server, no AI; the band is an estimate converted from the raw score |

Users register with a display name, email, password and consent to the data policy, and sign in with email/password or Google. Accounts, profiles, prompts, writing sessions, drafts, submissions, reports, practice exercises and the roadmap are stored in PostgreSQL and are available on every device. The browser only keeps a temporary copy of a draft that is still being sent.
By default the basic checker does not give a band. When Local AI is on, Mistral 7B returns the score, reasons and improvement advice in the same grading run. Qwen translates the feedback into Vietnamese and screens out junk or non-English essays. The results are experimental and not calibrated against examiners, so scores are for reference only.

## Architecture in brief

```
Browser ──► Web + API (Next.js, Vercel) ──► PostgreSQL (Supabase) ◄── Worker (AI machine)
                                                   ▲                      │
                            queue lives in the DB  │                      ▼
                     (assessment_runs, speaking_attempts)       Local AI services (FastAPI)
                                                                Writing :8001 · Speaking :8002
```

The web app never calls the models directly. A submission creates a `queued` row in the database; a **worker** on a GPU machine picks up the job, calls the AI service and writes the result. The web app reads results from the database. Listening does not go through a worker.

## Quick start

### UI and Listening only (no AI needed)

1. `npm ci`
2. Create a PostgreSQL database (Supabase, or `npm run db:up`), then run `database/schema.sql`, `database/seed.sql` and the files in `database/migrations/` in order.
3. `cp .env.example .env.local` and fill in `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`.
4. `npm run dev` and open the exact URL in `BETTER_AUTH_URL`.

Writing is not graded at this level: submissions stay in the queue. To try grading without a band: `npm run worker -- --basic`.

### All three skills on a local machine

Do the steps above, then on a **GPU machine** (one command per terminal):

| Task | Command | Details |
|------|---------|---------|
| Writing AI service | `npm run ai:serve` | section [Local AI](#local-ai) |
| Writing worker | `npm run worker` | section [Grading (worker)](#grading-worker) |
| Ollama for Speaking (port 11435) | `ollama serve` with `OLLAMA_HOST=127.0.0.1:11435` | section [Speaking Part 2 locally](#speaking-part-2-locally) |
| Speaking AI service | `python -m scripts.speaking_server` | same section |
| Speaking worker | `npm run worker:speaking` | section [Connecting Speaking to the website](#connecting-speaking-to-the-website) |
| Website | `npm run dev` | |

### Live site (Vercel)

The web app runs on Vercel and the database on Supabase; only the **worker and the AI services** run on the team's machine. Deployment steps and Production variables are in [Deployment](#deployment); Speaking is covered in [Speaking on Vercel](#speaking-on-vercel). Summary:

1. Run `schema.sql`, `seed.sql` and the migrations on Supabase.
2. Vercel: import the repo, production branch `main`, set the environment variables (do not set `LLM_*`).
3. On the AI machine, `.env.local` uses the **same database**; start the AI services and both workers as in the table above.
4. If a worker is off, submissions stay safely in the queue and are graded once the worker runs again.

## Running locally

Requires Node.js >= 20.19, npm and a PostgreSQL database (Supabase, or the bundled Docker container).

```sh
npm ci
cp .env.example .env.local
# Fill in DATABASE_URL, BETTER_AUTH_SECRET and BETTER_AUTH_URL in .env.local.
npm run dev
```

Generate `BETTER_AUTH_SECRET`:

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`npm run dev` can be slow the first time a page is opened because it compiles. To try the compiled production build, stop the dev server with Ctrl+C, then run `npm run build` and `npm start`. Always open the exact URL in `BETTER_AUTH_URL`. `npm run build` needs `DATABASE_URL`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` (in `.env.local` or as environment variables); without them the build stops while generating pages.

### Environment variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Random string of at least 32 characters, used to sign sessions |
| `BETTER_AUTH_URL` | Origin the app runs at; `http://127.0.0.1:3000` on a dev machine |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional: Google sign-in |
| `SMTP_*`, `MAIL_FROM` | Optional: password-reset email |
| `LLM_BASE_URL`, `LLM_API_TOKEN` | Only on the machine that runs the worker with AI |
| `PROMPT_RECENT_COUNT` | Optional: number of most recent prompts excluded from random selection |
| `PRIVACY_CONTACT_EMAIL` | Optional: contact email shown on `/privacy` |
| `POSTGRES_PASSWORD` | Only with the bundled Docker database (`npm run db:up`) |
| `SPEAKING_AI_URL` | Speaking service; if empty, `http://127.0.0.1:8002` is used (only on the machine running the Speaking worker) |
| `SPEAKING_PRACTICE_LOCAL` | Optional: enables pronunciation practice on a local web app |
| `SPEAKING_PRACTICE_URL`, `SPEAKING_PRACTICE_TOKEN` | On Vercel: HTTPS proxy and token for pronunciation practice (see Speaking on Vercel) |

Never commit `.env.local`, and never share these values in chat or documents.

## Database

The structure is in `database/schema.sql` and the initial data in `database/seed.sql`. For a new database, run those two files in order (Supabase SQL Editor, or `psql -f`).

Later additions are in `database/migrations/`: `001_speaking_attempts.sql` (Speaking: recordings and audio) and `002_listening.sql` (Listening: drafts and attempts). Run them in numeric order **after** `schema.sql` and `seed.sql`. Each file only adds tables and is safe to run more than once. For a database that is already in use, try them on a test database first. There are 28 tables in total.

> `database/reset.sql` deletes every table and all data. Do not run it on a database in use.

Local database (optional, needs Docker): set `POSTGRES_PASSWORD` in `.env.local`, use the same password in `DATABASE_URL` (`postgresql://bandcraft:<password>@127.0.0.1:15432/bandcraft`), then run `npm run db:up`. Stop it with `docker compose down`; adding `-v` also deletes the data.

## Deployment

The web app (UI and API) runs on Vercel, the database on Supabase, and the grading worker on a machine with AI.

1. Vercel: **Add New → Project**, choose this repository, framework Next.js. The production branch is `main`. The region is Seoul (`vercel.json`), the same region as the database.
2. Set the Production environment variables:
   - `DATABASE_URL`: the **transaction pooler** string (port 6543) with `?uselibpqcompat=true&sslmode=require`.
   - `BETTER_AUTH_SECRET`: a new string, different from the dev machine.
   - `BETTER_AUTH_URL`: the real web address, for example `https://<project>.vercel.app` (no trailing `/` or path).
   - `GOOGLE_*`, `SMTP_*`, `MAIL_FROM` as on the dev machine. Do not set `LLM_*`.
3. Deploy. If the assigned address differs from `BETTER_AUTH_URL`, fix that variable and redeploy.
4. Google Cloud, OAuth client: add the web address as an Authorized JavaScript origin and `https://<project>.vercel.app/api/auth/callback/google` as a redirect URI.
5. To let any Google account sign in: on Google's Branding page, enter the home page `https://<project>.vercel.app/welcome` and the privacy policy `https://<project>.vercel.app/privacy`, then Publish. The content of `/privacy` (`src/app/privacy/page.tsx`) must match how the app handles data.
6. AI machine: `.env.local` uses the same database (port 5432, with the SSL parameters); run `npm run ai:serve` and `npm run worker`.

Notes:

- Sign-in only works at the exact address in `BETTER_AUTH_URL`; Vercel preview links redirect to that address.
- If the worker is off, submissions wait in the queue.
- The live site and a dev machine share a database if they use the same `DATABASE_URL`: anything you try will show up on the live site.
- The SSL connection above encrypts traffic but does not verify the server certificate. To verify it, download Supabase's CA certificate and use `sslmode=verify-full&sslrootcert=...`.

## Local AI

Mistral can run on this machine's GPU and is called over HTTP by the grading worker. This is an experimental mode: the checked checkpoint can give wrong feedback and does not detect off-topic essays. It has not been calibrated against examiners.

Add to `.env.local` in the root folder (without a `NEXT_PUBLIC_` prefix):

```dotenv
LLM_BASE_URL=http://127.0.0.1:8001
LLM_API_TOKEN=YOUR_RANDOM_TOKEN_AT_LEAST_32_CHARACTERS
```

Generate a random token and keep it only in `.env.local`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run two terminals and keep them open:

```powershell
# Terminal 1: load both models onto the GPU. Wait for "Application startup complete".
npm.cmd run ai:serve

# Terminal 2: restart the website after changing .env.local.
npm.cmd run dev
```

Check that the AI is ready at `http://127.0.0.1:8001/health`. The service listens on loopback only, is not exposed to the Internet, handles one essay at a time and can take a few minutes.

## Grading (worker)

A submission creates a `queued` grading run in the `assessment_runs` table. The website does not grade by itself: a **worker** takes waiting submissions, grades them and writes scores and feedback to the database.

```powershell
npm.cmd run worker              # needs LLM_BASE_URL and the AI service running (npm run ai:serve)
npm.cmd run worker -- --once    # grade everything waiting, then exit
npm.cmd run worker -- --basic   # no AI needed: basic checks only, NO band
```

The worker uses `DATABASE_URL` from `.env.local`, so running it on the AI machine is enough: a web app on another machine that shares the database will show the reports. Be careful with `--basic` on a shared database: it processes every waiting submission, and graded submissions are not graded again.

- No worker: submissions wait in the queue, and a learner who closes the page loses nothing.
- AI not running: the worker waits and does not mark submissions as failed.
- Transient errors (lost connection, more than 5 minutes) are retried up to 3 times with increasing delay. A malformed result or a quotation that is not in the essay is marked `failed`; the learner clicks **Re-grade** (at most 3 runs per submission).
- After grading, the worker creates 2–3 practice suggestions tied to the feedback and updates the skill tracking level. A report without suggestions gets them generated when the learner opens the page.
- A `running` run older than 10 minutes (the worker was stopped midway) goes back to the queue.
- Submissions made before grading runs existed are queued automatically by the worker.

The AI report takes the overall band, the scores and reasons for the four criteria, and the improvement advice from Mistral's original response. Qwen translates the feedback items and is never given the prompt or the essay to grade again. The website checks Mistral's quotations against the essay before highlighting them and keeps Mistral's suggested rewrites unchanged. Items that could not be translated still show the original feedback.

The four criteria are shown together with the word count, paragraph count, recognised linking words, content words used at least three times and the number of places where grammar needs checking. Harper runs offline inside the worker process to detect some grammar, spelling and repetition problems; it does not take part in the band calculation. Feedback with a position is coloured, and the fix appears right under the paragraph.

This pilot reuses the runtime in `tmp/mistral-pilot/.venv` and the weights already downloaded to `tmp/mistral-pilot/hub`. Keep both folders. Another machine has to prepare the runtime and the exact snapshots named in `scripts/local_ai_server.py`; this is not yet a self-contained deployment package. The current runtime has Python 3.14, PyTorch 2.11/CUDA 12.8, Transformers 5.16.1, PEFT 0.22.0, bitsandbytes 0.50.2, FastAPI 0.136.3, Uvicorn 0.52.4 and python-dotenv 1.2.3.

If the folder `tmp/mistral-pilot/qwen-feedback` is missing, download the Qwen checkpoint used to translate feedback once before starting the service:

```powershell
& .\tmp\mistral-pilot\.venv\Scripts\python.exe -c "from huggingface_hub import snapshot_download; snapshot_download('unsloth/Qwen3-4B-Instruct-2507-bnb-4bit', local_dir='tmp/mistral-pilot/qwen-feedback', allow_patterns=['*.json', '*.jinja', '*.safetensors', '*.txt'])"
```

Check the website adapter with `npm.cmd test` and the Python parser and API boundary with `npm.cmd run ai:test`.

## Speaking Part 2 locally

The pilot API runs separately with Python 3.12 and Ollama. VieNeu-TTS v3 Turbo pre-generates English audio for the five cue cards. faster-whisper `small.en` runs on CPU with INT8. Qwen3 4B Instruct scores three criteria on a trial basis and returns advice and quotation anchors from the transcript.
Words, syllables and individual sounds are marked on both the original recording and the re-practice attempts.
On the AI machine, set `$env:SPEAKING_PRONUNCIATION_PILOT = "1"` before running `scripts.speaking_server` to enable the estimated PR band. It is only computed when at least 25 seconds of speech are detected, at least 45 validly aligned words in at least four segments, coverage of at least 70% and at least four primary-stress samples. The PR band combines sound clarity (50%), intonation and rhythm (35%) and word stress (15%). The band conversion thresholds are currently trial rules, waiting to be compared with teacher scores on free speech. When all four criterion scores are available, the worker writes the estimated Part 2 band.

Run the following PowerShell commands from the repository root. Internet access is needed the first time to install packages and download models. Models and prompt audio are stored in `tmp/speaking-ai`.

```powershell
py -3.12 -m venv tmp/speaking-ai/.venv
$speakingPython = ".\tmp\speaking-ai\.venv\Scripts\python.exe"
& $speakingPython -m pip install -r scripts/speaking-requirements.txt
& $speakingPython -m scripts.speaking_ai
```

Terminal 1 runs a separate Ollama process for Speaking.

```powershell
$env:OLLAMA_HOST = "127.0.0.1:11435"
$env:OLLAMA_MODELS = Join-Path (Get-Location) "tmp/speaking-ai/ollama"
$env:OLLAMA_NO_CLOUD = "1"
ollama serve
```

Terminal 2 pulls Qwen and starts the API. Later runs can use only the last line once Ollama is up.

```powershell
$env:OLLAMA_HOST = "127.0.0.1:11435"
ollama pull qwen3:4b-instruct
& .\tmp\speaking-ai\.venv\Scripts\python.exe -m scripts.speaking_server
```

If the right model is already in an Ollama listening on 11434, set `$env:SPEAKING_OLLAMA_PORT = "11434"` before starting the API and use that process.

```powershell
$speakingUrl = "http://127.0.0.1:8002"
Invoke-RestMethod "$speakingUrl/health"
Invoke-RestMethod "$speakingUrl/api/speaking/part2/prompts"
curl.exe -fS "$speakingUrl/api/speaking/part2/prompts/useful-skill/audio" -o tmp/speaking-ai/useful-skill.wav
curl.exe --fail-with-body -sS --max-time 130 "$speakingUrl/api/speaking/part2/assess" -F "promptId=useful-skill" -F "audio=@C:\path\to\answer.webm"
```

Send an English answer for the chosen cue card. The API accepts WAV, WebM/Opus or MP4/AAC up to 12 MiB and 120 seconds. The result contains the transcript, timestamped segments, speech-rate figures and three trial bands. Error responses carry a `code` so the caller can retry or re-record as appropriate. While one run is being processed, the next one receives HTTP 429. The service listens on loopback, processes locally and does not store audio or transcript history. The API description is available at `http://127.0.0.1:8002/openapi.json`.

To try pronunciation practice on a local web app, set `SPEAKING_PRACTICE_LOCAL=1` in `.env.local` and run the web app and `npm run worker:speaking` on the same machine as the AI. Submit a Part 2 answer, open the Speaking history and click a word in the original recording. Choose **Practise this segment**, listen to the model voice and record again or pick an audio file. The internal API `POST /api/speaking/part2/practice/reference` takes a `text` field. `POST /api/speaking/part2/practice/score` additionally takes an `audio` field (at most 15 seconds). This version keeps progress and the latest result in the current tab. Re-read audio is kept in memory only for playback. The pronunciation model store is at `tmp/speaking-ai/pronunciation`. [Pronunciada model and data licences](https://github.com/moglearn/pronunciada/blob/main/docs/LICENSING.md)

Testing and comparing speech recognition against hand transcripts: each manifest entry has the form `{"audio":"sample.wav","text":"Reference transcript."}`, with the audio path relative to the folder containing the manifest. WER ignores punctuation and case and keeps numbers as written.

In the check on 32 read English sentences from four Vietnamese speakers in [L2-ARCTIC](https://psi.engr.tamu.edu/l2-arctic-corpus/), the WER of faster-whisper is 29.17% and that of Gipformer is 81.06% (a rerun fully documented in `evaluation/asr-results.json` in the engineering report; the first run gave 13.61% and 65.51% on a clip set whose list was not kept). This is a test for choosing the speech recogniser on read sentences. The quality of Part 2 band scoring needs a set of free-speech answers scored by teachers.

```powershell
$speakingPython = ".\tmp\speaking-ai\.venv\Scripts\python.exe"
& $speakingPython -m unittest discover -s tests -p test_speaking_ai.py
& $speakingPython -m pip install sherpa-onnx==1.13.8 sherpa-onnx-core==1.13.8
& $speakingPython -m scripts.speaking_asr_benchmark tmp/speaking-ai/manifest.json
```

### Connecting Speaking to the website

The website only stores recordings and queues them. On the machine that runs the Speaking service above, open one more terminal:

```powershell
npm.cmd run worker:speaking
```

That machine needs a `.env.local` with `DATABASE_URL`, and a database where `database/migrations/001_speaking_attempts.sql` has been run. The worker takes waiting recordings, sends them to the service, then stores the transcript and scores. The service has no token and listens on loopback only, so the worker must run on the same machine. The five prompts on the web (`src/data/speaking-prompts.ts`) must match `CARDS` in `scripts/speaking_ai.py`.

### Speaking on Vercel

1. Run the migrations in `database/migrations/` on the PostgreSQL that the web app and worker share. Keep Ollama, FastAPI and `npm run worker:speaking` running on the AI machine. The worker calls `SPEAKING_AI_URL=http://127.0.0.1:8002`. Turn on `SPEAKING_PRONUNCIATION_PILOT=1` on FastAPI if you want the estimated PR band.
2. To use **Practise this segment** on Vercel, create a separate HTTPS hostname for the pronunciation practice service. The proxy or tunnel keeps the `Host` header unchanged and forwards only the two POST paths below to FastAPI at `127.0.0.1:8002`. Keep the FastAPI and Ollama ports on loopback.
3. On Vercel, set `SPEAKING_PRACTICE_URL` to the proxy's HTTPS origin, for example `https://speaking-ai.example.com`, and store `SPEAKING_PRACTICE_TOKEN` as a server-side secret. Set the same token and `SPEAKING_PRACTICE_PUBLIC_HOST=speaking-ai.example.com` in the environment of the Python process and restart it. Use a long, randomly generated token. When running the web app locally on the same machine as this Python process, set the same token in `.env.local` if FastAPI has the token enabled.

Example Caddy configuration on the machine that runs FastAPI:

```caddyfile
speaking-ai.example.com {
    @practice {
        method POST
        path /api/speaking/part2/practice/reference /api/speaking/part2/practice/score
    }
    handle @practice {
        reverse_proxy 127.0.0.1:8002
    }
    handle {
        respond 404
    }
}
```

A Part 2 recording is limited to 4 MiB, and each practice request to 2 MiB including multipart overhead. The history loads a summary first, then loads the pronunciation details of the report that is open, to avoid packing many results into one response. After deploying, submit a recording, wait for the report, click a word to hear it, generate the model voice and send one re-read attempt.

## Testing

Real AI is not needed to run the tests.

```sh
npm run typecheck        # TypeScript type check
npm test                 # 115 tests run without a database; the 5 database suites skip themselves
```

To run all 5 database-backed suites (Writing, grading, practice, Speaking, administration), use a **temporary** PostgreSQL that already has `schema.sql`, `seed.sql` and the migrations applied, and set `TEST_DATABASE_URL`. Each test runs inside a transaction that is rolled back, but **do not point it at the live site's database**:

```sh
TEST_DATABASE_URL="postgresql://bandcraft:<password>@127.0.0.1:15432/bandcraft" npm test   # 165/165 pass on PostgreSQL 17
```

Python tests for the two AI services (they need the Python runtimes from the Local AI and Speaking sections): `npm run ai:test` and `python -m unittest discover -s tests -p test_speaking_ai.py`. The AI evaluation data and scripts are in `evaluation/` of the engineering report, not in this repository.

## Trying the live site

Address: <https://bandcraft-sigma.vercel.app>. Try it in this order:

1. Open `/welcome` and **Register** with an email and a password (8–128 characters), and tick the data-policy consent. Google sign-in works only for accounts that already exist.
2. **Listening**: take a part or a full test, submit and see the score. It is graded on the server, no AI machine needed.
3. **Writing**: choose a prompt, write the essay (the draft autosaves every 10 seconds) and submit. The essay is graded only while the team's AI machine has the worker running; otherwise it shows as waiting and is not lost.
4. **Speaking Part 2**: allow the microphone, record 5–120 seconds and submit. The Speaking worker also has to be running.
5. There is no admin account in the sample data. Grant access by setting `role = 'admin'` for that account in the `users` table.

The live site shares a database with a dev machine if they use the same `DATABASE_URL`, so use a separate test account. If every page that needs sign-in shows a 500/503 error, check the database (Supabase can be paused when unused for a while) and the `DATABASE_URL` variable on Vercel.

## Submission package (zip)

The source zip contains exactly the contents of this repository, **without** `node_modules/`, `.next/`, `tmp/` (Python runtimes and model weights), `.env*` and `tsconfig.tsbuildinfo`. Unzip it and follow [Quick start](#quick-start): `npm ci`, create a database, `cp .env.example .env.local` and fill in the three required variables. The UI and Listening run without AI. Grading Writing and Speaking needs a GPU machine and the models downloaded separately (see Local AI and Speaking Part 2 locally), because the weights are not in the package. The package contains no real credentials; `.env.example` has sample values only.

If the GitHub repository is private, it cannot be cloned without access: the owner has to add the reviewer as a collaborator or make the repository public. The zip contains the same source.

## Google OAuth

Fill in both `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in `.env.local`, using an OAuth client of type Web application. In Google Cloud, the Authorized redirect URI must exactly match `BETTER_AUTH_URL` plus `/api/auth/callback/google`. For example, with `BETTER_AUTH_URL=http://localhost:3000`, enter `http://localhost:3000/api/auth/callback/google`. Google requires a match on protocol, host, port and path ([Google guide](https://developers.google.com/identity/protocols/oauth2/web-server)). Restart `npm run dev` after changing environment variables.

The **Sign in with Google** button only signs in an existing account; a Google account that is not registered is sent to the sign-up page. The **Sign up with Google** button asks for consent to the policy before creating an account. A new account goes to profile setup; a registered account continues to the prompts page. The auth pages redirect to the origin in `BETTER_AUTH_URL`, which avoids mixing `localhost` and `127.0.0.1`.

An email already registered with a password must sign in with the password, open Settings and choose **Link Google account**. Only a Google account with the same email can be linked; the **Google linked** status is read from the account API. The app never merges accounts automatically. Revoked consent, an expired session or a missing link each have their own message; OAuth errors never show tokens or secrets.

The callback tests use a simulated Google identity at the provider boundary and run the real state, cookie, session and Better Auth logic. Signing in with a real Google account still has to be checked against the Google Cloud configuration and confirmed by a person.

## Forgot password

The sign-in page has a **Forgot password?** link. The email contains a single-use link that is valid for 1 hour; after the password is changed, every session is signed out. Email sending is configured with `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` (see `.env.example`). When it is not configured, `npm run dev` prints the link to the terminal, while `npm start` hides the feature.

`MAIL_FROM` only needs a display name (for example `BandCraft Admin`); the app combines it with the `SMTP_USER` address, and it also accepts the full form `Name <address>`.

## Structure

```text
src/
├── app/                         # Next.js routes, pages and layouts
│   └── api/                     # API: profile, writing sessions, submissions, feedback ratings
├── auth/                        # Better Auth server/client/config
├── components/                  # UI and React adapters for learning state
├── domain/
│   ├── models.ts                # Types, schemas and existing model helpers
│   └── practice.ts, roadmap.ts  # Practice selection rules, roadmap types
├── services/
│   ├── evaluator.ts             # Evaluator interface + basic implementation
│   └── local-evaluator.ts       # Calls the local AI and validates the result
├── server/
│   ├── grading/                 # Chooses the grading service, converts results to rows
│   └── repositories/            # SQL
└── data/                        # Prompts, exercises and sample data
worker/index.ts                  # Grading loop
database/                        # schema.sql, seed.sql, reset.sql
compose.yaml                     # Local PostgreSQL
```

## UI behaviour

- The profile has a read-only email, name, band 4.0–9.0, exam date, Vietnamese/English language and an option to hide the identity in the navigation bar.
- The writing room autosaves a draft to the server every 10 seconds, the timer is kept on the server, it asks whether to resume an unfinished session and opens a confirmation when time is up. Each learner has at most one open session. If the network drops, the draft is kept temporarily in the browser; if two devices edit at once, a conflict is reported instead of overwriting.
- Reports are stored in the account and can be seen on other devices. Helpful, Not helpful and Report grading error are stored in `feedback_ratings`; administrators view and handle error reports at `/admin`. Deleting a submission also deletes its draft, report and ratings.
- Practice exercises save a draft to the account while typing; completing one needs at least 15 words and all three self-check items, and is not graded automatically. If skipped, another exercise for the same criterion is suggested when available.
- The roadmap is stored per week (Monday, Vietnam time), each activity has a reason and a status; changing the target band prompts an update. History has date/topic filters and pagination; the chart prefers the learner's own scored submissions, and sample data is always labelled separately.
- Deleting the profile in Settings: re-enter the password (a Google account must have just signed in); all personal data is removed and the log keeps only the deleted identifier. An admin account cannot delete itself.
- Practice has three levels Foundation / Developing / Advanced, each with its own focus, examples and transfer task (`src/data/lessons.ts`). The level is chosen in this order: the `level` the evaluator attaches to each comment → the criterion score of the essay → one band below the target when there is no assessment yet (`src/domain/practice.ts`).
- Guests who are not signed in see the introduction page `/welcome`. The two roles are fully separate: learners cannot open `/admin`, and an administrator who opens a learner page is redirected to `/admin`.
- The API authorises by path: `/api/admin/...` administrators only, `/api/me/...` any account for its own profile, everything else learners only (`withLearner`). `tests/api-guards.test.ts` checks every route.
- The interface is available in Vietnamese and English. Text in the interface uses `t("…", "…")`; API error messages and system-stored Vietnamese sentences are translated in `src/domain/system-text.ts` (when adding a new message, add its translation, and the test will remind you). Prompts, exercises, skill names, sample reports and AI feedback are content and are shown exactly as stored.
- Light/dark: a toggle in the navigation bar, remembered per browser. CSS colours are written with `light-dark(light, dark)`; strong backgrounds use `--forest-solid` and `--green-solid`.
- **Export data** opens `/export`: click **Save as PDF** and choose the browser's PDF printer; JSON can still be downloaded.
- Each administration screen has its own address: `/admin`, `/admin/review`, `/admin/exercises`, `/admin/rubrics`, `/admin/users`, `/admin/reports`.
- `/admin` (only accounts with `role = 'admin'`) manages prompts, exercises, content approval, rubrics, locking/unlocking users and viewing grading error reports. Editing approved content creates a new version awaiting approval; every action writes `audit_logs`. Administrators cannot see learners' essays, only the excerpt of the feedback that was reported. The rubric configuration is stored and attached to the grading run, but the AI model does not read it yet.

There is no cloud AI service. Local AI is a trial on a personal machine that handles one essay at a time. Sample reports are for viewing only and store nothing. Prompt names, exercises and feedback content stay in the language they were written in; the main controls are available in Vietnamese and English. No fake band, confidence or proficiency level is assigned to basic-check results.

For how to run the checks, see [Testing](#testing). The tests are in `tests/`; they do not call a real AI.
