# Offline Calendar MVP

An offline-first calendar application built with React, Next.js, and TypeScript in a monorepo structure.

## Architecture

This monorepo follows a clean architecture pattern with clear separation of concerns:

- **apps/web**: Next.js React application (UI layer; calendar views, event editor, CalDAV proxy API routes)
- **apps/api**: Radicale CalDAV server (run via `check-radicale.sh`); config, dev auth, and optional legacy Express server
- **packages/domain**: Pure business logic, types, and commands (uses iCal models)
- **packages/data-local**: Dexie IndexedDB implementation (stores iCal strings)
- **packages/sync-polling**: CalDAV-based sync engine with leader election
- **packages/sync-sse**: Server-Sent Events sync strategy (stub for future)
- **packages/sync-ws**: WebSocket sync strategy (stub for future)
- **packages/shared**: Shared utilities (IDs, time, logging)

UI components (Radix-based sidebar, calendar grids, event chips, modals) live in `apps/web/src/components/` and `apps/web/src/features/calendar/`.

### Data Model

The application uses **iCal (RFC 5545)** as the native data format:
- Events are stored as iCal VEVENT components
- Calendars are represented as CalDAV collections
- No conversion layer between domain and transport - iCal strings flow directly to/from the CalDAV server

## Technology Stack

- **pnpm**: Package manager
- **Turbo**: Monorepo build system
- **Next.js**: Web framework
- **React Query (TanStack Query)**: Server state management
- **Radix UI**: Accessible primitives (sidebar, dialog, select, etc.)
- **Dexie**: IndexedDB wrapper
- **Luxon** & **date-fns**: Date/time and calendar UI
- **Zod**: Schema validation
- **Tailwind CSS**: Utility-first CSS framework
- **Web Locks API**: Leader election (browser native)
- **Radicale**: CalDAV/CardDAV server
- **tsdav**: CalDAV client library
- **ical.js**: iCal parsing and manipulation
## Getting Started

### Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0
- Python 3.9+ (for Radicale CalDAV server)

### Installation

```bash
pnpm install
```

### Development

#### 1. Install Radicale

First, install Radicale (CalDAV server). Choose the method that works best for your system:

**Option A: Using pipx (Recommended for macOS/Linux)**
```bash
# Install pipx if you don't have it
brew install pipx  # macOS
# or: python3 -m pip install --user pipx  # Linux

# Install Radicale using pipx
pipx install https://github.com/Kozea/Radicale/archive/master.tar.gz
```

**Option B: Using Homebrew (macOS only)**
```bash
brew install radicale
```

**Option C: Using pip with virtual environment**
```bash
# Create a virtual environment
python3 -m venv ~/venv-radicale
source ~/venv-radicale/bin/activate

# Install Radicale
python3 -m pip install --upgrade https://github.com/Kozea/Radicale/archive/master.tar.gz

# Note: You'll need to activate this venv before running Radicale
```

**Option D: Using system package manager (Linux)**
```bash
# Ubuntu/Debian
sudo apt-get install radicale

# Or download from PyPI
python3 -m pip install --user radicale
```

#### 2. Setup Development Authentication

Radicale is configured with `htpasswd` authentication for development. Set up a test user:

```bash
cd apps/api
./setup-dev-auth.sh
```

This creates a test user with:
- Username: `test`
- Password: `test`

#### 3. Configure Environment Variables

Create a `.env.local` file in `apps/web/`:

```bash
CALDAV_URL=http://localhost:5232
CALDAV_USERNAME=test
CALDAV_PASSWORD=test
```

Use `CALDAV_*` for server-only (recommended; credentials stay on the server). Alternatively you can use `NEXT_PUBLIC_CALDAV_*` if the client needs the URL. CalDAV requests go through Next.js API routes (`/api/sync/pull`, `/api/sync/push`, `/api/calendars`), so credentials are not exposed when using server-side env vars.

#### 4. Start Development Servers

Start both the Radicale server and web app:

```bash
pnpm dev
```

This will start:
- Radicale CalDAV server on http://localhost:5232
- Web app on http://localhost:3333 (root redirects to `/month/{today}`)

The Radicale server stores calendar data in `apps/api/data/radicale/collections/`. For load/sync testing, open `/dev/chaos`.

**Note:** The `apps/api` dev script runs Radicale via `check-radicale.sh`. If you use a virtual environment for Radicale, run it manually from `apps/api` (e.g. `source venv/bin/activate && python3 -m radicale --config ./radicale-config`). An optional legacy Express API (with its own sync/events routes and failure simulation) is available with `pnpm --filter @offline-calendar/api run dev:legacy` from the repo root.

### Build

Build all packages and apps:

```bash
pnpm build
```

### Type Check

Type-check all packages:

```bash
pnpm type-check
```

### Lint

Lint all packages:

```bash
pnpm lint
```

## Project Structure

```
offline-calendar/
├── apps/
│   ├── api/           # Radicale CalDAV server (check-radicale.sh), config, dev auth; optional Express (dev:legacy)
│   └── web/           # Next.js React application (port 3333)
├── packages/
│   ├── domain/        # Business logic and types
│   ├── data-local/    # Dexie IndexedDB implementation
│   ├── sync-polling/  # Polling sync engine
│   ├── sync-sse/      # SSE sync (stub)
│   ├── sync-ws/       # WebSocket sync (stub)
│   └── shared/        # Shared utilities
└── tooling/
    ├── eslint-config/ # Shared ESLint config
    └── tsconfig/      # Shared TypeScript configs
```

## CalDAV Integration

This application uses **CalDAV** (RFC 4791) for calendar synchronization:

- **Backend**: Radicale CalDAV server
- **Client**: tsdav library for CalDAV operations
- **Format**: iCal (RFC 5545) for event data
- **Sync**: Incremental sync using sync-tokens

### Radicale Configuration

The Radicale server is configured via `apps/api/radicale-config`:

- **Port**: 5232 (default CalDAV port)
- **Auth**: htpasswd (run `./setup-dev-auth.sh` in `apps/api` to create a `test`/`test` user)
- **Storage**: Filesystem in `apps/api/data/radicale/collections/`
- **Rights**: Owner-only (users can only access their own calendars)

For production, use a stronger htpasswd encryption (e.g. bcrypt), LDAP, or another auth backend, and TLS.

### iCal Model Usage

The domain layer works directly with iCal Components:

```typescript
import { createVEVENT, getEventSummary, getEventStart } from "@offline-calendar/domain";

// Create an event
const vevent = createVEVENT(uid, "Meeting", start, end, { description: "..." });

// Extract properties
const title = getEventSummary(vevent);
const startTime = getEventStart(vevent);

// Convert to iCal string for storage/transport
const icalString = veventToICalString(vevent);
```

See `packages/domain/src/model/ICalEvent.ts` for all helper functions.
