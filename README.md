# Offline Calendar MVP

An offline-first calendar application built with React, Next.js, and TypeScript in a monorepo structure.

## Architecture

This monorepo follows a clean architecture pattern with clear separation of concerns:

- **apps/web**: Next.js React application (UI layer)
- **apps/api**: Radicale CalDAV server configuration
- **packages/domain**: Pure business logic, types, and commands (uses iCal models)
- **packages/data-local**: Dexie IndexedDB implementation (stores iCal strings)
- **packages/sync-polling**: CalDAV-based sync engine with leader election
- **packages/sync-sse**: Server-Sent Events sync strategy (stub for future)
- **packages/sync-ws**: WebSocket sync strategy (stub for future)
- **packages/ui**: Reusable calendar UI components
- **packages/shared**: Shared utilities (IDs, time, logging)

### Data Model

The application uses **iCal (RFC 5545)** as the native data format:
- Events are stored as iCal VEVENT components
- Calendars are represented as CalDAV collections
- No conversion layer between domain and transport - iCal strings flow directly to/from the CalDAV server

## Features

- ✅ Calendar grid view (month/week/day)
- ✅ Create/edit/delete events
- ✅ Calendar visibility toggle
- ✅ Offline-first (works without server)
- ✅ Automatic sync (polling every 30s, leader-gated)
- ✅ Forced sync on tab activation and manual trigger
- ✅ Tailwind CSS for UI styling
- ✅ Outbox pattern (queues operations when offline)
- ✅ Simulated server failures (15-25% rate)
- ✅ Multi-tab support (leader election)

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
# Server-side only (not exposed to browser)
CALDAV_URL=http://localhost:5232
CALDAV_USERNAME=test
CALDAV_PASSWORD=test
```

**Note:** These credentials are now server-side only for security. The CalDAV communication happens via Next.js API routes (`/api/sync/pull` and `/api/sync/push`), so credentials are never exposed to the browser.

#### 4. Start Development Servers

Start both the Radicale server and web app:

```bash
pnpm dev
```

This will start:
- Radicale CalDAV server on http://localhost:5232
- Web app on http://localhost:3333

The Radicale server stores calendar data in `apps/api/data/radicale/collections/`.

**Note:** If you installed Radicale with `pipx`, the command in `apps/api/package.json` should work. If you used a virtual environment, you may need to update the `dev` script to activate the venv first, or run Radicale manually:

```bash
# If using venv
source ~/venv-radicale/bin/activate
python3 -m radicale --config ./apps/api/radicale-config

# If using pipx or system install
python3 -m radicale --config ./apps/api/radicale-config
```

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
│   ├── api/          # Express server with in-memory store
│   └── web/           # Next.js React application
├── packages/
│   ├── domain/        # Business logic and types
│   ├── data-local/    # Dexie IndexedDB implementation
│   ├── sync-polling/ # Polling sync engine
│   ├── sync-sse/      # SSE sync (stub)
│   ├── sync-ws/       # WebSocket sync (stub)
│   ├── ui/            # Reusable UI components
│   └── shared/        # Shared utilities
└── tooling/
    ├── eslint-config/ # Shared ESLint config
    └── tsconfig/      # Shared TypeScript configs
```

## Technology Stack

- **pnpm**: Package manager
- **Turbo**: Monorepo build system
- **Next.js**: Web framework
- **React Query**: Server state management
- **Dexie**: IndexedDB wrapper
- **Luxon**: Date/time handling
- **Zod**: Schema validation
- **Tailwind CSS**: Utility-first CSS framework
- **Web Locks API**: Leader election (browser native)
- **Radicale**: CalDAV/CardDAV server
- **tsdav**: CalDAV client library
- **ical.js**: iCal parsing and manipulation

## CalDAV Integration

This application uses **CalDAV** (RFC 4791) for calendar synchronization:

- **Backend**: Radicale CalDAV server
- **Client**: tsdav library for CalDAV operations
- **Format**: iCal (RFC 5545) for event data
- **Sync**: Incremental sync using sync-tokens

### Radicale Configuration

The Radicale server is configured via `apps/api/radicale-config`:

- **Port**: 5232 (default CalDAV port)
- **Auth**: None (for development)
- **Storage**: Filesystem in `apps/api/data/radicale/collections/`
- **Rights**: Owner-only (users can only access their own calendars)

For production, configure authentication (htpasswd, LDAP, etc.) and TLS.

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

## License

MIT
