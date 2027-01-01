# NceiJARVIS

Next.js app for startups, funders and builders:
- **Home:** animated network view with sign-up and sign-in.
- **Accounts:** email and password, scrypt-hashed, signed httpOnly session cookie.
- **Digest:** each user follows up to 8 topics and gets a daily digest from Hacker News (cached per day). If `LLM_BASE_URL` is set, a short brief is written from the headlines only.
- **Matcher:** users publish listings (raising, funder, selling services, client, selling a repo, buyer). The server scores counterpart listings and users can send intro requests. Contact details are shared only with the person you request an intro from.
- **Chat, Catalogue, Planner, Commands:** the OpenJarvis tools from the earlier version.

## Deploy (Railway, Fly.io, a VPS, or any host that runs Docker)
Live voice needs a server that stays on, so this app no longer deploys to Vercel as it is.
1. Push this folder to a private Git repository and create a service from it. The `Dockerfile` is ready to use.
2. Add a PostgreSQL database and set `DATABASE_URL`. Tables are created automatically.
3. Set `SESSION_SECRET` (`openssl rand -hex 32`), `CRON_SECRET` (`openssl rand -hex 24`), `ADMIN_PASSWORD`, `GEMINI_API_KEY`, `SITE_URL` and `ENABLE_SCHEDULER=1`.
4. Run ONE copy of the app. The host must provide HTTPS, because browsers block the microphone without it.
5. Check `/api/health`, then sign in, open `/jarvis` and press Start talking.

## Run locally
```
npm install
cp .env.example .env.local   # fill in DATABASE_URL and SESSION_SECRET
npm run dev
```

## Before you take real users
- **Legal:** connecting startups with investors may count as brokering securities in some countries. Charge flat fees, not a share of deals, and get a lawyer to review. Add terms and a privacy policy.
- **Trust:** add email verification, listing moderation and a report button. Selling code needs verification and escrow, which this app does not do.
- **Email:** the digest is web-only. Add a sender such as Resend and a Vercel Cron job to email it.
- **Scale:** login rate limiting is per server instance. Use a shared store such as Upstash Redis for production, and move schema creation into proper migrations.
- **Matching:** scoring is rule-based with keyword overlap. Embeddings (for example pgvector) would match by meaning.
- **Digest sources:** only Hacker News today. Reliable funding data needs paid sources whose licences you must check.

## Sample listings
Set `ADMIN_KEY` (16+ characters) in Vercel and redeploy. While signed in, open `/api/admin/seed?key=YOUR_KEY` to add 26 clearly labelled sample listings (all fictional). Open `/api/admin/seed?key=YOUR_KEY&action=remove` to delete them once you have real listings. Samples show a SAMPLE tag and cannot receive intros.

## Venture Studio (from the NCEI Jarvis blueprint)
Console tab "Venture Studio": Idea Bank (17 categories; open, private-by-invitation, concept seeking a founder, venture seeking partners), Build With Me (six participation models), Help Wanted (paid, collaboration, expert advice, co-founder search), applications with owner accept/decline, and a fit score using the blueprint weights (skills 30, experience 20, industry 15, commitment 15, availability 10, geography and language 10). Contact email is shared only after the owner accepts. Nothing implies equity; publishing does not protect an idea. Not built yet: agency services and payments, validation reports, workspaces, Arabic RTL, organisation accounts.

## Email digest and cron
Set RESEND_API_KEY, EMAIL_FROM, SITE_URL and CRON_SECRET (16+ chars). vercel.json runs /api/cron/digest daily at 05:00 UTC for members who switched the email digest on. Topic results are cached once per topic per day and shared.

## Agency, workspaces and challenges (blueprint workflows C, D, E, F)
- Agency tab: request a service (6 departments, 5 commercial formats), providers send proposals, the client approves one, the provider delivers, the client accepts or asks for changes, the client records a payment and the provider confirms receipt. Status moves only in that order, every step is logged, payment rows are never edited, and a request is Reconciled when confirmed payments equal the agreed price. The platform does not move money. Providers turn on "I offer services" in the profile. A paid Help Wanted post can be turned into a service request.
- Workspaces tab: private startup rooms from an idea or an existing business: roadmap stage, team (only people you accepted), tasks and milestones, and a validation report built from the seven blueprint areas. Reports separate founder-provided text from missing evidence and are not predictions. If LLM_BASE_URL is set, unverified AI questions are added and labelled.
- Co-founder matching: members who tick "let founders find me" appear as suggestions on Build With Me posts, with skills and bio only. Invite, they reply, the owner accepts, contact is shared.
- Challenges tab: organisations publish a problem, you approve it before it shows (signed in, then open /api/admin/challenges?key=ADMIN_KEY to list pending, add &id=N&action=publish), members submit, the owner shortlists, contact is shared on shortlist.
- Not built: reviews, retainers and milestone billing, proposal templates, notifications, file storage, organisation accounts, Arabic right-to-left layout, membership tiers and billing.

## Admin console and voice studio

Open `/admin` (or `/#admin`, which redirects). Sign in with `ADMIN_PASSWORD` (set in Vercel; 10+ characters; also requires `SESSION_SECRET`). The password is never stored in code or the database. Changing it signs out all admin sessions.

Admin can: see stats; search, disable/enable or delete members; close registration; hide console tabs and built-in services on the Talk page; add custom services (links must start with `/` or `https://`); publish or reject pending challenges; and write a voice script for any section, then generate AI audio and show a "Listen to me" button there.

Voice: set `GEMINI_API_KEY` (Google AI Studio) for a generated voice. Without it, the button uses each visitor's browser voice. Hiding a tab hides it only; it does not delete data or block its API.

## Commercial Execution Layer

- **Agency Network**: requests, proposals, approval, delivery, acceptance, payment record (Agency tab).
- **Marketplace**: providers publish fixed-price packages; ordering skips proposals and starts the project in delivery.
- **Project Operations**: provider milestones, client approval of each milestone, full event history.
- **Commercial Ledger**: when the client approves, the arrangement is frozen: platform commission (admin sets 0 to 30%, default 10%), participant shares named by the provider (collaborator, creator, referrer; up to 5, 60% total), and the provider keeps the remainder. Shares are `pending` until the client's payments are confirmed in full, then `payable`; the admin marks them `settled` after the transfer is made outside the platform (Admin, Ledger). Members see their own lines under Agency, Earnings. Cancelled projects void pending lines.
- **AI Business Copilot**: "Check my brief" on the request form lists what a provider would need and is missing (rule-based, no model needed).
- **Institutional Services**: admin adds programmes, memberships and partnerships (Admin, Institutional); members send enquiries.

NceiJARVIS records and tracks; it does not hold or move money. Recorded shares are not legal advice. Have a lawyer review your terms before taking real payments.

## Daily Insights and notifications

- **Daily Insights**: one issue per day, published at 12:00 Beirut time, kept forever at `/insights` (archive), `/insights/YYYY-MM-DD` and `/insights/feed.xml` (RSS). Each issue has regional headlines (Wamda and any `DIGEST_FEEDS`), what builders are discussing on Hacker News, an optional AI read of those headlines (clearly labelled, only if an AI key is set), and counts of public activity on NceiJARVIS. Every headline links to its source.
- **How it runs**: `vercel.json` has a cron at 10:00 UTC (12:00 Beirut in winter, 13:00 in summer when Lebanon is on UTC+3; change to `0 9 * * *` in summer if you want exactly noon). The cron needs `CRON_SECRET`. As a fallback, opening `/insights` after 12:00 Beirut time publishes today's issue if it is missing. If the news sources are unreachable, the issue is retried and not published empty. Vercel Hobby allows 2 cron jobs; this project uses exactly 2 (digest and insights).
- **Newsletter email**: members opt in under Digest. Needs `RESEND_API_KEY`, `EMAIL_FROM`, `SITE_URL`. Each member gets each issue once (up to 150 per run); one-click unsubscribe in every email.
- **Notifications**: members get an in-app Notices bell and an email for proposals, approvals, deliveries, milestones, payments, payable shares and settlements. Each member can switch the emails off (Digest tab or the link in the email). In-app notices always appear.

## Jarvis: briefing, radar and context-aware chat

- **Briefing and radar** (no AI needed): the dashboard opens with a short briefing in the Jarvis voice and a list of things that need attention: proposals waiting, undelivered or unaccepted work, projects past their agreed delivery time, payments to confirm, payable shares, pending applications, profile gaps. Each line opens the right screen. It is rule-based, so it never invents anything.
- **Ask Jarvis** (needs `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`): a drawer on every tab. Jarvis knows the member's name, skills, topics, the tab they are on, the project they are viewing (only if they are the client or provider) and the radar. It can only suggest and draft; it cannot send messages, move money or change records. Member-written text is passed as data and Jarvis is told never to follow instructions inside it.
- **Cost control**: `CHAT_DAILY_LIMIT` messages per member per day (default 40).
- **Voice and wording** live in `lib/persona.js`. Edit it to change the personality.
- Google AI Studio offers an OpenAI-compatible endpoint, so `LLM_BASE_URL` can point at it with your Gemini key as `LLM_API_KEY`. Check Google's current documentation for the exact URL and model name.

## Public pages: JARVIS chatbot, inquiry form, privacy notice

- **JARVIS chatbot** (bottom-right on public pages): works with no AI key, answering from the built-in FAQ in `lib/faq.js`. With `LLM_BASE_URL` set it answers in the Jarvis voice from the same FAQ only, up to `PUBLIC_CHAT_DAILY_LIMIT` messages a day, then falls back to the FAQ. Rate-limited per visitor. It cannot see accounts or take actions.
- **Inquiry form** at `/inquiry`: stored in the database, read and handled under Admin, Inquiries. Needs explicit consent, has a honeypot and rate limits. Set `INQUIRY_NOTIFY_EMAIL` to be emailed on each one.
- **Cookie notice banner, Privacy Policy, Terms of Use, Cookie Notice**: written to match what the app actually does (only essential cookies, no analytics). You must set `LEGAL_ENTITY`, `LEGAL_ADDRESS`, `CONTACT_EMAIL`, `GOVERNING_LAW`, and have a lawyer review the texts before launch. These are drafts, not legal advice.
- **Known GDPR gap**: the site loads its font from Google Fonts, which sends visitors' IP addresses to Google. Self-hosting the font (for example with `next/font/google`, which downloads it at build time) removes that.
- **Known GDPR gap**: members cannot yet export or delete their own data in the app; the privacy page tells them to email the contact address.

## Workspace map, "Inside the brain", Jarvis in every service, shared template

- **My Brain** (first tab): signing up lands members in a workspace map with them at the centre and their topics, skills, posts, workspaces, projects, applications, matches and headlines around them, with ranked lists on the left and detail on the right. Built from `/api/brain`, which returns only the member's own data plus public post titles ranked for them.
- **/brain, "Inside NceiJARVIS brain"**: public page explaining the methodology and technicalities. Its numbers (fit weights, validation areas, fee-split example, departments) are read from the code, so they stay accurate.
- **Jarvis inside each service** (needs `LLM_BASE_URL` for AI; otherwise labelled template fallbacks): structure a rough idea and suggest roles; draft an application message; improve a service brief; draft a proposal scope; write a package description; summarise challenge submissions; prepare a brief of an inquiry for the admin. Rule-based and always on: proposal notes (budget fit, typical price from three or more past projects, plain-language fee split, warnings), "for your topics" headlines, radar. Visible, editable memory under Ask Jarvis. Jarvis only fills forms or shows text; members press send.
- **Jarvis Plus**: an admin can switch it on per member (Admin, Members). It multiplies their daily AI allowance. There is no payment system behind it.
- **Shared HUD template**: every page has the corner brackets, the top system strip, the bottom status bar and the same panel style (`components/HudFrame.js` and the end of `app/globals.css`).

## Business Desk and pilot tools (added for the JARVIS 100 pilot)

- **Business Desk** (console tab): business profile, a 13-question diagnostic, a Business Competitiveness Report (rules-based scores per area, shown as bands), one-click service requests from each recommendation, an AI Productivity Audit (labelled an estimate, assumptions shown), Outcomes (baseline and follow-up, each marked estimated / reported / verified) and MENA access (curated opportunities plus a market-entry checklist). Scoring is in `lib/desk.js`; there is no hidden model.
- **Provider trust**: members apply for verification (Agency, Providers); admins verify or suspend (Admin, Providers). Optional setting "Only verified providers can send proposals". Clients rate providers after accepting delivery. Either side can report an issue; admins resolve it (Admin, Issues). Files (2 MB, allow-listed types) can be attached to a project and are downloaded, never rendered.
- **Pilot dashboard** (Admin, Pilot): the seven pilot indicators against their targets, cohort tags (for example "JARVIS 100"), verified versus reported change, outcome verification, CSV export.
- **Opportunities** (Admin): 14 curated, sourced entries (Lebanon first) are published automatically on first run; the admin adds or deletes entries, each with a named source and a reliability label. Nothing is scraped.
- **Audit log** (Admin): admin sign-ins and key actions. No secrets are written to it.
- **Your data** (Digest tab): members download their data as JSON or delete their account (personal content removed and the member anonymised; agency records the other party needs are kept, name removed).
- No new environment variables.

Not built yet: Arabic and right-to-left interface, two-factor sign-in for admin, self-hosted fonts, payments.

## Open entry, video hero and the admin CMS
- `/explore` is a public read-only page (opportunities, ideas, build roles, services, challenges). Login has a "Maybe later" button that goes there.
- Home hero is `public/hero30.mp4` (30 s loop, poster `public/hero-poster.jpg`). Service slides follow the video clock. Edit them in Admin > Video and slides. `/services` shows the same as a full page.
- Admin entry: open `/#admin` or go to `/admin` and type the password there. Never put the password in a URL.
- Admin > Content places text, image, audio and video blocks into page slots (see `lib/cms.js`). Media library limit is 3 MB per file; put bigger videos in `public/`.
- Admin > Audio studio: script, voice, style, preview, trim, fades, volume, speed, save to library, place on a page. Generating a voice needs `GEMINI_API_KEY`; uploading your own audio works without it.

## JARVIS personality and workflow (spec implementation)
- `lib/jarvis.js`: the six-stage protocol (Understand, Analyze, Recommend, Mobilize, Execute, Monitor), JARVIS section names next to business names, canonical voice lines, and a rule-based command router. It never claims an action happened.
- Console: Command Center is the post-login home. A command bar and "JARVIS ONLINE" status drawer are on every console screen (press / to focus). `/api/command` interprets an objective and proposes a plan; `/api/command/status` returns live counts only.
- Business Diagnostics report ends with a next-step bundle (`/api/desk/bundle`): priorities, proposed work, verified-provider shortlist, a budget range only if real package prices exist, a 30-day plan, and an explicit approval button.
- Home hero has a "Sound on" button playing `public/hero-score.mp3`, an original ambient score. No film music is included.

## Example content
Admin > Example content adds or removes clearly marked examples (6 ideas, 6 roles, 3 challenges, 6 collaboration-proposal drafts). They name no real person, company or agreement. Remove them before inviting members.

## v18: Resources, Pages, Inbox and admin digest
- `/resources`: public list of sources (seeded once from `lib/resources-seed.js`, then edited in Admin > Resources).
- Admin > Pages: your own pages at `/p/your-address` (plain-text markup, no HTML), optional footer link.
- Admin > Inbox and digest: forward emails to `POST /api/inbound/email?key=INBOUND_SECRET`, or paste them. Links become unpublished drafts; you review and publish.
- New env vars: `INBOUND_SECRET` (16+ chars), `ADMIN_DIGEST_EMAIL`. Weekly admin digest cron: Mondays 06:00 UTC (`/api/cron/admin-digest`, uses `CRON_SECRET`).

## v19
- Fonts self-hosted in `public/fonts` (SIL OFL). No Google Fonts requests.
- Security: site-wide headers (CSP, frame deny, HSTS, nosniff), database-backed rate limits on login, signup, admin login, inquiry, JARVIS chat/command and the inbound webhook; inbound key via `X-Inbound-Key` header.
- Payments: the provider adds how they want to be paid (instructions + optional https link) on a project; the client sees it and records the payment. NceiJARVIS never holds or processes money or card data.
- Admin: merged tabs (Community content, Audio, one Opportunities list with Live/Drafts), new Topics editor.

## v20
- Services: one catalogue (22 services, 6 departments) in `lib/agency.js`, editable in Admin > Services (hide, add, brief questions, starter package templates, real usage figures). Old service names are relabelled once automatically.
- One front door: Business Desk starts the work; the Agency tab is "My requests" plus a Browse services view with real price ranges (from published packages only).
- Providers can list the services they cover; only they are notified of new requests. Daily "Your day" nudge via `/api/cron/nudges`.
- Admin > Videos: upload MP4/WebM up to 40 MB (sent in parts) or paste a YouTube, Vimeo or direct .mp4/.webm link, then choose the section.
- Admin > Security: live setup checklist and 2FA. Set `ADMIN_TOTP_SECRET` (generate it in that screen) to require an authenticator code at sign-in.
- New env vars: `ADMIN_TOTP_SECRET` (optional), plus those from v18/v19 (`INBOUND_SECRET`, `ADMIN_DIGEST_EMAIL`).

## v21 — Community chat
- `/community`: three columns. Left: Trending (real 7-day activity), NCEI Team pins, active topics. Centre: conversation (posts, questions, polls, replies, likes, accepted answers). Right: chat rooms and topics.
- Members only. Updates every 12 s (polling, not websockets). Reports go to Admin > Community chat, where you can post as the NCEI Team, pin, hide, lock rooms and add rooms.
- Rate limited per member. Links are https only. Nothing is shown that is not in the database.
- No new env vars. Tables are created automatically.

## v22 — Idea Validator, mentors, events, JARVIS community answers, admin Controls
- **Idea Validator** (Venture Studio > Validate idea): a checklist (9 areas) that scores how well an idea is described and tested. Not a prediction. Optional JARVIS written feedback. Private unless the member shares it with the NCEI team.
- **Mentors** (Venture Studio > My profile opt-in, > Mentoring): opt-in only; mentors approve every introduction; contact details shared only after acceptance.
- **Question routing**: a new community question notifies matching opted-in mentors (capped per day).
- **Events** (Admin > Events): real entries only, Beirut time, https links. Shown in the community and used by JARVIS.
- **JARVIS** answers from real community posts, unanswered questions, polls and events when asked.
- **Admin > Controls**: switches for each feature and limits. Admin > Mentors, Admin > Idea validator.
- No new env vars. Tables are created automatically.

## v23 — Entry paths, member-suggested opportunities, HUD background
- Home page "What brings you here?" (9 paths, `lib/intents.js`) and a "Start here" panel on the member dashboard.
- Business Desk > Opportunities: members can suggest a sourced opportunity; it is saved as an unpublished draft for admin review (https source required).
- Original HUD background (`public/hud-bg.webp`) at 50% under every page. Mobile home navigation no longer overflows.

## v24 — Get started page, President's announcement, announcement banner
- `/start`: every page and all services with their addresses; each service link opens the request form pre-filled. Admin > Start page hides default entries or adds links.
- Admin > Announcement: a dismissible banner across the site (on/off, link, expiry date).
- `/letter` is now the President's announcement (draft for approval; source text in `lib/announcement.js`, also used for the narration).
- No new env vars.

## v25
- /brain: removed the "Priority services, in build order" table.

## v26 — Talk to Jarvis demo slideshow
`/jarvis` now has a "Demo menu" on the left and a stage on the right. Slide 1 is the original Jarvis display (video + hotspots); slides 2–9 are screenshots of real pages (`public/demo/slide*.webp`, empty-state captures, no member data). "Play the demo with voice" plays pre-recorded AI narration (`public/demo/s0–s8.mp3`) and advances slides with matching captions. Voice starts only after a click (browser autoplay rules); "Sound off" auto-advances on a timer. Admin > Controls has a switch "Talk to Jarvis demo slideshow" (`demoTour`) to hide it. Component: `components/DemoTour.js`.

## v27
Original HUD artwork replaces `public/jarvis.jpg` and `public/jarvis-anim.mp4`. The priority-services list is removed from the signed-in My Brain panel (`components/Brain.js`).


## v23: safety, live voice and My workspace
- **Database errors are no longer hidden.** Before, one failed query silently switched the whole site to an empty preview database until restart. Now the error is reported and the real database stays in use.
- **Sign-in is required** for live voice, voice actions and sending email. Next.js moved from 14 to 15.
- **Live voice** at `/jarvis` saves ideas, runs an idea check-up, finds and saves opportunities, sets reminders and opens pages. It keeps talking while pages change.
- **Facts come only from NCEI data** (`lib/ncei-search.js`). Google Search was removed from voice.
- **My workspace** at `/workspace`: private ideas, saved opportunities and reminders.
- Questions Jarvis could not answer are stored in the `ws_questions` table once the member agrees.
- **NCEI platforms and official guides** are part of voice search. Edit `lib/platforms.js` to change what Jarvis says about each platform. Partner4Impact and NCEI Research have no link until their addresses are confirmed.
