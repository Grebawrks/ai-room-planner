# AI Room Planner

Plan a room that actually fits your furniture. Enter the room dimensions and the
furniture you own, and the app generates a top-down floor plan with every
placement validated against real-world clearances.

This repository is the **initial development setup**: a working, production-shaped
foundation you can build features on top of.

---

## Quick start

```powershell
npm install
npm run dev
```

Open <http://localhost:3000>.

No database server, no API key and no native build tools are required. The data
layer uses Node's built-in SQLite module and creates `data/app.db` on first use.

## Requirements

| Tool    | Version                            |
| ------- | ---------------------------------- |
| Node.js | **20.9 or newer** (tested on 26.x) |
| npm     | 10 or newer                        |
| Git     | any recent version                 |

Check your local versions:

```powershell
node --version
npm --version
git --version
```

The minimum Node version is enforced by the `engines` field in `package.json`.

## Scripts

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Development server with hot reload on port 3000     |
| `npm run build`      | Production build (fails on type errors)             |
| `npm start`          | Serve the production build                          |
| `npm run lint`       | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `npm run typecheck`  | `tsc --noEmit` over the whole project               |
| `npm test`           | Vitest unit suite (run once)                        |
| `npm run test:watch` | Vitest in watch mode                                |
| `npm run format`     | Prettier, including Tailwind class sorting          |
| `npm run verify`     | typecheck → lint → test → build, the full gate      |

Run `npm run verify` before opening a pull request.

## Tech stack

| Concern    | Choice                                               |
| ---------- | ---------------------------------------------------- |
| Framework  | Next.js 16 (App Router, React 19, Server Components) |
| Language   | TypeScript, `strict` mode                            |
| Styling    | Tailwind CSS v4 with CSS custom-property tokens      |
| Validation | Zod (shared between UI, Server Actions and API)      |
| Data       | SQLite via Node's built-in `node:sqlite`             |
| Testing    | Vitest + Testing Library                             |
| Linting    | ESLint + Prettier                                    |

### Why so few dependencies

Every dependency is something that can break the build in a year. The data layer
is a small hand-written repository module on top of the standard library instead
of an ORM, and the floor plan is drawn with inline SVG instead of a canvas
library. That keeps the install fast and the behaviour easy to explain.

## Project structure

```
src/
├── app/                      # Routes (App Router)
│   ├── actions.ts            # Server Actions (create / delete a room)
│   ├── api/rooms/route.ts    # JSON API: GET list, POST create
│   ├── rooms/
│   │   ├── page.tsx          # Saved rooms
│   │   ├── loading.tsx       # Skeleton for the list
│   │   ├── new/page.tsx      # Room form
│   │   └── [id]/page.tsx     # Plan detail: SVG plan, metrics, validation
│   ├── error.tsx             # Route error boundary
│   ├── not-found.tsx         # 404
│   ├── globals.css           # Design tokens + base styles
│   └── layout.tsx            # Root layout
├── components/
│   ├── ui/                   # Button, Card, Field primitives
│   ├── floor-plan.tsx        # SVG renderer
│   ├── room-form.tsx         # Client form (useActionState)
│   └── site-*.tsx            # Header and footer
├── data/
│   └── furniture-catalogue.ts # Built-in furniture definitions
├── domain/                   # Pure business logic, no framework imports
│   ├── layout/
│   │   ├── engine.ts         # Deterministic placement algorithm
│   │   ├── validator.ts      # Independent rule checking
│   │   └── types.ts
│   ├── furniture/
│   └── room/                 # Types, Zod schema, presentation constants
├── lib/
│   ├── db/                   # SQLite client and room repository
│   ├── room-plan.ts          # Room record → validated plan
│   └── utils.ts              # cn(), formatters
└── test/setup.ts             # Vitest setup
```

**Layering rule:** `domain/` never imports React, Next.js or the database. It is
plain TypeScript, which is why it can be unit tested in milliseconds and reused
on the client or the server.

## How the planner works

1. **Normalise** — the room and the furniture selection are turned into a list of
   items, expanded by quantity.
2. **Order** — items are sorted by functional priority (bed → seating → table →
   storage → appliance → lighting → decor), then by footprint area, then by name.
   The piece that defines the room gets the best position.
3. **Place** — for each item every distinct rotation is tried on a coarse grid
   (10 cm, widened automatically for very large rooms). Candidates closer to a
   wall win; ties break top-to-bottom then left-to-right. This packs furniture
   against the walls and keeps the centre of the room free.
4. **Validate** — a separate pass checks the result against the rules instead of
   trusting the generator: boundary violations, overlaps, minimum gaps, floor
   coverage, and items that could not be placed at all.

Rules enforced in `WALL_CLEARANCE_CM`, `ITEM_GAP_CM` and
`CROWDED_FLOOR_USAGE_RATIO`:

- at least **5 cm** between an item and a wall;
- at least **10 cm** between two items;
- furniture should cover **no more than 60%** of the floor.

The engine is **deterministic**: the same input always produces the same plan, so
every layout is explainable and regression-testable.

All measurements are stored as whole centimetres to avoid floating-point drift.

## Data model

SQLite, created automatically on first query (`src/lib/db/client.ts`):

```sql
rooms(id TEXT PK, name, room_type, width_cm, length_cm, height_cm, created_at, updated_at)
room_furniture(id TEXT PK, room_id FK → rooms.id ON DELETE CASCADE,
               catalogue_item_id, quantity, created_at)
```

The furniture **catalogue is code**, not data (`src/data/furniture-catalogue.ts`),
so nothing needs seeding. Only the user's rooms are persisted.

To reset the local database, delete `data/app.db` and restart the app.

## HTTP API

The form uses Server Actions, but the same use cases are exposed as JSON for
scripts and future clients.

```powershell
# List rooms
curl http://localhost:3000/api/rooms

# Create a room
curl -X POST http://localhost:3000/api/rooms `
  -H "Content-Type: application/json" `
  -d '{\"name\":\"Living room\",\"roomType\":\"living-room\",\"widthCm\":420,\"lengthCm\":520,\"heightCm\":260,\"furniture\":[{\"catalogueItemId\":\"sofa-3\",\"quantity\":1}]}'
```

| Status | Meaning                                       |
| ------ | --------------------------------------------- |
| 201    | Room created                                  |
| 400    | Body is not valid JSON                        |
| 422    | Validation failed (field-level issues listed) |

## Environment variables

Copy `.env.example` to `.env.local` and adjust as needed. `.env.local` is
git-ignored; `.env.example` is the committed template.

| Variable               | Default                 | Purpose                          |
| ---------------------- | ----------------------- | -------------------------------- |
| `APP_URL`              | `http://localhost:3000` | Base URL for absolute links      |
| `NEXT_PUBLIC_APP_NAME` | `AI Room Planner`       | Displayed name                   |
| `DATABASE_PATH`        | `data/app.db`           | Override the SQLite file (tests) |

Never commit real secrets. `.gitignore` blocks every `.env*` file except the
example.

## Testing

```powershell
npm test
```

The suite covers the parts where bugs are expensive: the placement engine
(clearances, non-overlap, determinism, rotation, unplaceable items), the
validator, the Zod contracts and the formatting helpers.

Add tests next to the code as `*.test.ts`. UI components use jsdom through
Testing Library.

## Common issues

| Symptom                              | Fix                                           |
| ------------------------------------ | --------------------------------------------- |
| `node` is not recognised             | Install Node 20.9+, then reopen the terminal  |
| Port 3000 already in use             | `npm run dev -- -p 3001`                      |
| Changes to `data/app.db` not visible | Stop the dev server, delete the file, restart |
| Type errors after pulling            | `npm install`, then `npm run typecheck`       |

## Roadmap

Deliberately left for the next iterations:

- drag-and-drop editing of an existing plan;
- multiple floors per project and door/window openings;
- accounts and sharing (the schema is already keyed by UUID text ids);
- an AI provider integration for natural-language room descriptions
  (`OPENAI_API_KEY` is already reserved in `.env.example`).

## License

Private study project. Not licensed for redistribution.
