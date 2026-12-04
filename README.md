# StateSync Web: Collaborative Dashboard Studio

> **Websites That Resume Themselves** — Full-stack operational state capture, offline queueing, Lamport conflict resolution, and cross-device session reconstruction.

---

## Problem Statement

Most modern web applications only persist **committed database records**. If a browser crashes, a laptop loses Wi-Fi, a tab is accidentally closed, or a user switches from a laptop to a tablet mid-task, everything in-flight is lost:

- Half-typed titles, unsubmitted forms, and unsaved drag coordinates
- Canvas scroll offsets, zoom level, open drawers, and active text cursor positions
- Multi-step workflow progress and temporary scratchpad calculations

**StateSync Web** solves this by treating the **entire operational UI and workflow context**—not just saved records—as a continuously versioned, recoverable state machine.

### How StateSync Web Works (Operational State vs. Simple DB Saves)

| Dimension | Traditional DB Save | StateSync Web (`StateSnapshot`) |
| :--- | :--- | :--- |
| **UI Position** | Lost on reload | Captures `scrollX`, `scrollY`, `zoom`, `sidebarOpen`, `inspectorOpen`, and drawers |
| **Unsaved Work** | Discarded unless user clicks Save | Debounced (300ms) + `beforeunload` flush to IndexedDB (`idb`) with per-widget dirty tracking |
| **Workflow Stage** | Restarts at Step 1 | Resumes exact wizard step (`Step 1`–`Step 4`) and focused sub-field |
| **Selection & Focus** | Cleared on crash | Restores `selectedWidgetId`, `activeFieldId`, and exact text `cursorOffset` |
| **Temp Calculations** | Wiped | Persists live scratchpad formula, variables, evaluated output, and filter sliders |
| **Navigation & Role** | Reset to defaults | Preserves active tab, breadcrumbs, sub-panels, and simulated role (`Admin` / `Editor` / `Viewer`) |
| **Offline Edits** | Fails or overwrites silently | Queues mutations per device in IndexedDB and auto-flushes on reconnect |
| **Concurrent Conflicts** | Last-write-wins data loss | Lamport clocks + per-entity sequence numbers trigger side-by-side resolution |

---

## System Architecture

```mermaid
flowchart TB
    subgraph Client["Next.js Client (Zustand + IndexedDB)"]
        UI["Interactive Canvas, Wizard & Inspector"] --> Store["useStudioStore (Unified StateSnapshot)"]
        Store -->|"300ms Debounce + beforeunload"| IDB[("IndexedDB: snapshots & mutationQueue\nkeyed per workspaceId::deviceId")]
        Store --> NetGate{"Online & Connected?"}
        NetGate -->|"Offline / Simulated Offline"| Queue["Append to IndexedDB mutationQueue"]
        Queue -->|"Reconnect Flush"| SocketClient["Socket.io Client"]
        NetGate -->|"Online"| SocketClient
    end

    subgraph Server["Node.js + Express + Socket.io Server (:4000)"]
        SocketClient <-->|"workspace:join / state:push / state:ack / state:remote_update"| SyncEngine["syncEngine.ts\n(Lamport Clock & Per-Entity Seq Diff)"]
        SyncEngine -->|"Non-overlapping"| Merge["Auto-Merge & Persist"]
        Merge --> SQLite[("SQLite (better-sqlite3)\nworkspaces + sync_events")]
        SyncEngine -->|"Overlapping Concurrent Edit"| Conflict["Emit state:conflict"]
    end

    Conflict --> Modal["Conflict Resolution Modal\nKeep Local | Keep Remote | Merge Both"]
    Modal -->|"state:resolve_conflict"| SyncEngine
    IDB -->|"Crash / Tab Reload"| Banner["Session Reconstructed Banner + DOM Focus/Scroll Restore"]
```

### Key Technical Mechanisms
1. **Per-Device Isolated IndexedDB:** Snapshots and offline mutation queues are keyed by `${workspaceId}::${deviceId}` so even multiple tabs in the same browser (`Laptop A` and `Tablet B`) behave as isolated physical devices with independent offline queues.
2. **Lamport Clock + Per-Entity Versioning:** Each widget, workflow wizard, scratchpad, and dashboard title carries its own `lamport` counter and `lastModifiedSeq`. Non-overlapping offline edits auto-merge cleanly; overlapping edits to the same entity trigger `state:conflict`.
3. **Cross-Device & LAN Handoff:** Clicking **Spawn Tablet B** opens a compact modal with a scannable QR code (`qrcode.react`) pointing to `?ws=<workspaceId>&device=Tablet-B`, including a one-click LAN IP toggle for mobile scanning and automatic client-to-server hostname resolution.

---

## Monorepo Structure

```text
statesync-studio/
├── package.json            # Root scripts (concurrently runs client + server)
├── shared/
│   ├── types.ts            # Unified StateSnapshot, WidgetEntity, ConflictItem & WS payloads
│   └── defaults.ts         # Default seed dashboard, formula evaluator, unsaved counter
├── server/
│   └── src/
│       ├── index.ts        # Express REST + Socket.io server (0.0.0.0:4000, LAN & CORS enabled)
│       ├── db.ts           # SQLite (WAL mode) persistence for snapshots & sync_events
│       ├── syncEngine.ts   # Lamport validation, auto-merge & conflict detection
│       └── verifySync.ts   # Automated sync & conflict unit tests
└── client/
    └── src/
        ├── app/page.tsx                    # Studio entry
        ├── store/useStudioStore.ts         # Unified Zustand store
        ├── lib/
        │   ├── idbStore.ts                 # IndexedDB wrapper (snapshots & mutationQueue)
        │   ├── stateCapture.ts             # Emergency flush & DOM scroll/focus restoration
        │   ├── socketClient.ts             # Socket.io sync, offline queue flush & session ID
        │   └── conflictMerge.ts            # Keep Local / Keep Remote / Merge Both builder
        └── components/
            ├── DemoControlBar.tsx          # Top floating hackathon demo toolbar
            ├── RestorationBanner.tsx       # "Session Reconstructed" recovery banner
            ├── DashboardCanvas.tsx         # Pan/zoom dot-grid canvas with draggable widgets
            ├── WidgetCard.tsx              # KPI Card, Bar Chart, Formula Calc, Notes
            ├── InspectorPanel.tsx          # Right-hand property editor & unsubmitted drafts
            ├── WorkflowWizard.tsx          # 4-step guided widget builder
            ├── ScratchpadAndFilters.tsx    # Live scratchpad calculator, sliders & sync log
            ├── LiveStateDrawer.tsx         # Real-time StateSnapshot JSON & IDB queue viewer
            ├── ConflictModal.tsx           # Side-by-side conflict resolver
            └── HandoffModal.tsx            # Compact QR code + Tablet-B launcher modal
```

---

## Setup & Run Instructions

### Prerequisites
- **Node.js** `v20+` (verified on `v22.14.0`) and **npm**

### 1. Install Dependencies
From the `statesync-studio` root folder:

```bash
cd statesync-studio
npm run install:all
```

*(This runs `npm install` across the root workspace, `server/`, and `client/`.)*

### 2. Start Development Servers
```bash
npm run dev
```

This launches both processes concurrently:
- **Frontend (Next.js App Router):** `http://localhost:3000`
- **Backend (Express + Socket.io + SQLite):** `http://localhost:4000`

### 3. Production Build & Sync Tests (Optional)
```bash
npm run build
cd server && npx tsx src/verifySync.ts
```

---

## 60-Second Judge Testing Guide

Open **`http://localhost:3000`** in a desktop browser (`1440×900` recommended).

### 0:00 – 0:20 | Capture Operational State & Survive a Crash
1. **Scroll** the dashboard canvas (`scrollX`/`scrollY` updates live in the sub-toolbar).
2. Under **Simulated Role** in the left sidebar, switch from `Editor` to **`Admin`** (or `Viewer` to see read-only locks).
3. Open **Scratchpad & Filters** and change the formula expression (e.g., `mrr * 24 + 5000`)—do **not** click Save Checkpoint.
4. Open **Workflow Wizard** and advance to **Step 3: Styling & Density**.
5. Click **`Simulate Crash (Hard Reload)`** in the top floating bar.
   - **Observe:** The page reloads directly back into **Step 3**, preserves your **Admin** role, keeps the unsaved formula, restores canvas scroll, and displays the **"Session Reconstructed"** banner. Click **`Inspect Live State JSON`** to verify the live snapshot tree.

### 0:20 – 0:50 | Offline Queueing, Tablet-B Handoff & Conflict Resolution
1. Switch back to **Dashboard Canvas** and select **`Monthly Recurring Revenue`**.
2. Click **`Toggle Offline Mode`** on `Laptop A`, then edit the widget title in the right Inspector Panel to `"Laptop A Offline"`.
   - **Observe:** The header badge switches to **`Offline · 1 queued`**.
3. Click **`Spawn Tablet B`** in the top bar:
   - Scan the QR code on a phone (using the **"Switch QR to LAN IP"** toggle) **or** click **`Open Tablet B in New Tab`** (`?ws=studio-alpha&device=Tablet-B`).
   - On `Tablet B` (online), select **`Monthly Recurring Revenue`** and change its title to `"Tablet B Online"`.
4. Return to `Laptop A` and click **`Go Back Online`**.
   - **Observe:** Queued mutations flush automatically, Lamport conflict detection catches the overlapping edit, and the **Conflict Resolution Modal** opens with **`Keep Local (Laptop A)`**, **`Keep Remote (Tablet B)`**, and **`Merge Both`**. Choose **`Merge Both`** and click **`Apply Selected Resolution`** to converge both tabs.

### 0:50 – 1:00 | Clean Reset
Click **`Reset Demo`** in the top Demo Control Bar to clear IndexedDB, reset the SQLite workspace to the 4 default seed widgets, and reload cleanly for the next demo.
