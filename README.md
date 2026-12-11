# Travel Safety Risk Prediction System

A web application that aggregates travel risk data (weather, health advisories, political instability, natural disasters) and gives travelers a destination risk score, category alerts, checklists, travel plans, and alert subscriptions. Admins monitor feeds, publish manual alerts, handle user reports, and generate analytics.

## Pages

| Page | File | Access |
| --- | --- | --- |
| Login / Register | `public/index.html` | Public |
| Risk Dashboard & Destination Search | `public/dashboard.html` | Logged in |
| Alert Settings | `public/alerts.html` | Logged in |
| Travel Plans | `public/plans.html` | Logged in |
| Notifications | `public/notifications.html` | Logged in |
| Admin Panel | `public/admin.html` | Admin |

## Project structure

```
server.js              Express entry point
src/db.js              JSON-file persistence (swap for MongoDB/PostgreSQL)
src/auth.js            JWT auth, role guards, default admin bootstrap
src/data/destinations.js  Seed destinations, risks, checklists, emergency numbers
src/services/risk.js   Severity -> score -> Low/Moderate/High classification
src/services/feeds.js  Merges seed data, live weather (optional), manual alerts
src/services/notifications.js  Email (SMTP, optional) and in-app delivery
src/routes/            auth, destinations, user, admin APIs
public/                HTML pages, CSS, client JS
tests/                 Unit and API tests (node:test)
```

## Risk model

Each category (weather 30%, health 30%, political 25%, disaster 15%) has a severity from 0 to 4. Severity is converted to a 0 to 100 score, and the weighted sum gives the overall score. Scores of 60 and above are High, 30 to 59 Moderate, and below 30 Low. Every category reports its source so the data stays transparent.

## Setup

```bash
npm install
cp .env.example .env   # then edit JWT_SECRET and ADMIN_PASSWORD
npm start              # http://localhost:3000
npm test
```

Optional integrations: set `OPENWEATHER_API_KEY` for live weather, and the `SMTP_*` variables for email alerts. Without them the app still runs, using seed data and in-app notifications.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/destinations?q=`, `GET /api/destinations/:id`, `GET /api/destinations/:id/checklist`
- `GET|POST /api/user/subscriptions`, `DELETE /api/user/subscriptions/:id`
- `GET|POST /api/user/plans`, `DELETE /api/user/plans/:id`
- `GET /api/user/notifications`, `POST /api/user/notifications/:id/read`
- `GET /api/admin/overview`, `/feeds`, `/alerts`, `/reports`, `/reports/analytics`
- `POST /api/admin/alerts`, `POST /api/admin/alerts/:id/deactivate`, `POST /api/admin/reports/:id/resolve`

## Deployment (Render / Railway / AWS)

1. Push the repository to GitHub.
2. Create a Web Service with build command `npm install` and start command `npm start`.
3. Set `JWT_SECRET`, `ADMIN_PASSWORD`, and any optional keys as environment variables.
4. Use a persistent disk for `data/` or move `src/db.js` to a managed database before going to production.

## Notes and limitations

- Data is stored in a JSON file, which suits demos and small deployments. It is not safe for concurrent multi-instance use.
- Seed risk data is illustrative. Verify against official government advisories before relying on it for real travel decisions.
