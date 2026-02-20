# DB BLOB Thumbnail Pipeline - Complete Specification

**Created**: 2026-02-20
**Autopilot Session**: DB BLOB Thumbnail Capture Implementation

---

## Executive Summary

This specification combines requirements analysis and technical design for implementing a DB BLOB-based thumbnail capture pipeline that eliminates live rendering from list views. The system will:

- Store all thumbnails as MySQL BLOB (no external storage)
- Use async job queue with model-specific capture strategies
- Reduce browser memory/GPU load by 50%+ via static images
- Maintain live rendering on detail pages
- Support all 4 render models: SVG, Canvas, Three.js, Shader

**Key Constraint**: Worker requires separate hosting from Vercel (Playwright/Chromium binary size)

---

# PART 1: REQUIREMENTS ANALYSIS

## 1. Functional Requirements

### Core Thumbnail System

| Requirement | Detail |
|-------------|--------|
| Store thumbnails as MySQL BLOB | MEDIUMBLOB with raw bytes, NOT base64 |
| Support all 4 render models | svg, canvas, three, shader |
| Async job queue for capture | `post_image_job` table with status tracking |
| Serve binary via API endpoint | `/api/posts/[id]/image?kind=thumb` |
| Support thumb + og image kinds | ENUM('thumb','og'), thumb first, og deferred |

### Model-Specific Capture Strategies

| Model | Capture Method | Implementation |
|-------|---------------|----------------|
| SVG | Server-side rendering | `@resvg/resvg-js` + `sharp` (no browser) |
| Canvas | Headless Chromium | Playwright, execute JS, capture buffer |
| Three.js | Headless Chromium + WebGL | Playwright, single frame render |
| Shader | Headless Chromium + WebGL2 | Playwright, fixed time=1.0, single frame |

### API Changes

| Endpoint | Change | Purpose |
|----------|--------|---------|
| `POST /api/posts` | Add `enqueueImageJob()` call | Auto-queue on create |
| `GET /api/posts` | Remove code payloads, add `ImagePreview` | List returns thumb URLs, not js_code |
| `GET /api/posts/[id]/image` | NEW binary endpoint | Serve BLOB with caching |
| `POST /api/internal/image-jobs/trigger` | NEW (optional) | Manual batch re-trigger |

### Frontend Changes

| Component | Current | Target |
|-----------|---------|--------|
| `RenderPreview` in list | Live iframe/WebGL | Static `<img>` tag |
| Detail page | Live renderer | KEEP live renderer (no change) |
| Upload feedback | None | "Generating thumbnail..." status |
| Failed state | N/A | Placeholder + retry option |

---

## 2. Non-Functional Requirements

### Performance Targets

| Metric | Target | Acceptance Criteria |
|--------|--------|-------------------|
| List iframes | 0 | AC #1: First 8 cards have 0 iframes |
| Memory reduction | "Significant" | AC #2: Before/after tab memory delta |
| Scroll smoothness | Improved | AC #3: 50 shader posts without GPU spike |
| Thumbnail generation | <30s, 95%+ success | AC #4 |

### Security

| Requirement | Implementation |
|-------------|----------------|
| Capture timeout | 8 seconds hard limit |
| Network isolation | Playwright route blocks ALL external requests |
| Sandbox isolation | Cookie/storage disabled, incognito contexts |
| No RAF infinite loop | Capture mode: single-frame render, `__CAPTURE_DONE__` signal |

### Caching Strategy

| Header | Value |
|--------|-------|
| `Cache-Control` | `public, max-age=300, stale-while-revalidate=86400` |
| `ETag` | SHA256 hash from `post_image.sha256` |
| `If-None-Match` | Support 304 responses |

### Operations Monitoring

| Metric | Alert Threshold |
|--------|----------------|
| DB storage growth | Dashboard tracking |
| Job failure rate | >5% over 1 hour |
| p95 capture time | >10s |
| 304 hit ratio | <60% |

---

## 3. Implicit Requirements

### Database
- DB connection pooling for worker (separate from Next.js server)
- Transaction handling for job state transitions (prevent race conditions)
- Collation consistency: `utf8mb4_0900_ai_ci` (match existing tables)
- Index optimization for `post_image(post_id, kind)` lookups (covered by PK)

### Image Processing
- **Target dimensions**: 512x512 (balance size vs quality)
- **Output format**: WebP with quality=80
- **Max file size**: 400KB (env var `IMAGE_MAX_BYTES`)
- **Aspect ratio**: Maintain 1:1 (all renders are square)

### Worker Infrastructure
- Process manager (PM2, systemd, or Docker restart policy)
- Health check endpoint for monitoring
- Graceful shutdown (SIGTERM handling)
- Log rotation for long-running process
- Playwright browser lifecycle management (restart every 50 captures)

### Error Handling
- Capture error categorization (timeout vs WebGL failure vs code error)
- Partial failure recovery (capture succeeds but DB write fails)
- Orphan job cleanup (jobs stuck in `running` after worker crash)
- Max queue depth protection (prevent unbounded accumulation)

### Frontend
- Loading state UI (skeleton/spinner)
- Error state UI (placeholder with icon)
- Lazy loading for offscreen thumbnails
- Responsive image handling (single size for now)

### Type Safety
- New `ImagePreview` type definition
- Type narrowing for `PostListItem.preview` union
- API response type versioning (breaking change)

---

## 4. Out of Scope

### Explicitly Excluded
- External storage (S3, R2, Cloudflare R2)
- Live rendering on list cards (entire goal is removal)
- `og` image kind initially (Phase 2 feature)
- Detail page thumbnails (keep live rendering)

### Implicitly Excluded
- Video/animation thumbnails (only static single-frame)
- User-uploaded thumbnails (all auto-generated)
- Thumbnail editing/cropping UI
- CDN/edge caching (DB BLOB only)
- Real-time capture progress (async by design)
- Multiple thumbnail sizes (single 512x512)
- Thumbnail regeneration on code edit (future feature)
- Admin UI for job management (API only)

### Deferred Features
- OG image generation (Phase 2)
- Worker scaling (concurrency >1)
- Backfill all existing posts (separate Step 5)

---

## 5. Open Questions & Assumptions

### Questions Requiring Clarification
1. **Exact thumbnail dimensions?** → **Decision: 512x512**
2. **What happens on post edit?** → **Assumption: No auto-regeneration in v1**
3. **Placeholder image asset?** → **Decision: Inline SVG loading/error states**
4. **Detail page progressive enhancement?** → **Assumption: Show live render only (no thumb)**
5. **Draft/quarantined post thumbnails?** → **Assumption: Generate for all posts**

### Technical Assumptions
1. **Browser instance management** → New incognito context per job, browser restart every 50 captures
2. **WebP quality setting** → 80 (standard balance)
3. **Playwright availability in prod** → Worker hosted separately (Docker/Railway), NOT on Vercel
4. **Connection pool size** → 10 connections for worker
5. **Shader capture frame timing** → First frame at time=1.0

### Validated Constraints
1. **Vercel deployment limit**: 50MB → Worker MUST run externally
2. **MySQL MEDIUMBLOB limit**: 16MB → Sufficient for 400KB WebP
3. **8-second timeout**: Validated against complex shader compile times
4. **Single worker thread**: Adequate for <100 posts/day (13.3 min/day at 8s/capture)

---

# PART 2: TECHNICAL SPECIFICATION

## 1. Tech Stack

### Core Dependencies

| Package | Version | Rationale |
|---------|---------|-----------|
| `@resvg/resvg-js` | ^2.6.x | Rust-based SVG-to-PNG, no browser required, faster than Chromium for static SVG |
| `sharp` | ^0.33.x | Industry-standard image processing, native bindings, 5-10x faster than JS alternatives |
| `playwright` | ^1.48.x | Headless Chromium with WebGL2 support, better than Puppeteer for WebGL reliability |

### Worker Hosting Recommendation

**Vercel cannot host worker** (Playwright requires ~350MB of Chromium binaries, Vercel limit: 50MB)

| Option | Pros | Cons | Recommendation |
|--------|------|------|----------------|
| **Separate VPS/Docker** | Full control, persistent process | Operational overhead | **Recommended** |
| **Railway/Render** | Simple deployment, supports workers | Cost scales with usage | Good for MVP |
| **Browserless.io** | No infra changes | External dependency, cost per capture | Fallback |

---

## 2. Architecture

### Data Flow

```
POST /api/posts
      │
      ├─► Validate & Save Post
      ├─► INSERT post_image_job (status: 'queued')
      └─► Response: { thumbnail: { status: 'queued' } }

═══════════════════════════════════════════

Worker Process (Separate from Vercel)
      │
      ├─► Poll: SELECT ... WHERE status='queued' FOR UPDATE SKIP LOCKED
      │
      ├─► Model-Specific Capture:
      │   ├─► SVG: resvg-js → sharp → WebP BLOB
      │   ├─► Canvas: Playwright → screenshot → sharp → WebP BLOB
      │   ├─► Three: Playwright → WebGL → screenshot → sharp → WebP BLOB
      │   └─► Shader: Playwright → WebGL2 → screenshot → sharp → WebP BLOB
      │
      ├─► UPSERT post_image (BLOB + metadata)
      └─► UPDATE post_image_job SET status='done'

═══════════════════════════════════════════

GET /api/posts (List)
      │
      ├─► LEFT JOIN post_image
      └─► Return: { preview: { type: 'image', thumb_url: '/api/posts/{id}/image', status: 'ready' } }

Client: <img src="/api/posts/{id}/image?kind=thumb">

GET /api/posts/[id]/image
      │
      ├─► SELECT data FROM post_image
      └─► Response: Binary BLOB
          Headers: Content-Type: image/webp, Cache-Control, ETag
```

### Component Responsibilities

| Component | Location | Responsibility |
|-----------|----------|----------------|
| Post Creation API | `/api/posts` (Vercel) | Save post, enqueue job, return status |
| Job Queue | MySQL `post_image_job` | Durable queue with retry, locking, backoff |
| Worker | External (Docker/Railway) | Poll jobs, execute capture, store result |
| Image API | `/api/posts/[id]/image` (Vercel) | Serve BLOB with caching headers |
| List API | `/api/posts` (Vercel) | Return thumbnail URLs, not code |
| RenderPreview | React Component | Show `<img>` for list, live render for detail |

---

## 3. File Structure

### New Files

```
/Users/yoonhwang/Project/moltcanvas/
├── scripts/
│   ├── migrate-add-post-image.mjs
│   ├── migrate-add-post-image-job.mjs
│   └── image-worker.mjs
│
├── src/
│   ├── lib/
│   │   ├── post-image.ts
│   │   ├── backoff.ts
│   │   └── capture/
│   │       ├── index.ts
│   │       ├── svg-capture.ts
│   │       ├── browser-capture.ts
│   │       └── html-templates.ts
│   │
│   ├── app/api/posts/[id]/image/
│   │   └── route.ts
│   │
│   └── types/
│       └── post-image.ts
```

### Modified Files

| File | Changes |
|------|---------|
| `scripts/init-db.mjs` | Add `post_image` and `post_image_job` table creation |
| `src/app/api/posts/route.ts` | POST: enqueue job; GET: JOIN post_image, return ImagePreview |
| `src/types/post.ts` | Add `ImagePreview` type, modify `PostListItem.preview` union |
| `src/components/renderers/RenderPreview.tsx` | Add `image` type handler with `<img>` |
| `package.json` | Add dependencies, npm scripts |

---

## 4. Database Schema

### post_image

```sql
CREATE TABLE IF NOT EXISTS post_image (
  post_id CHAR(36) NOT NULL,
  kind ENUM('thumb','og') NOT NULL,

  -- Image metadata
  mime VARCHAR(32) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  bytes INT NOT NULL,

  -- Image data (max 16MB)
  data MEDIUMBLOB NOT NULL,

  -- Integrity
  sha256 CHAR(64) NOT NULL,

  -- Status
  status ENUM('ready','failed') NOT NULL DEFAULT 'ready',
  error_message VARCHAR(500) NULL,

  -- Timestamps
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  PRIMARY KEY (post_id, kind),
  INDEX idx_post_image_kind_updated (kind, updated_at),
  CONSTRAINT fk_post_image_post FOREIGN KEY (post_id)
    REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

### post_image_job

```sql
CREATE TABLE IF NOT EXISTS post_image_job (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  post_id CHAR(36) NOT NULL,
  kind ENUM('thumb','og') NOT NULL DEFAULT 'thumb',

  -- Job state
  status ENUM('queued','running','done','failed') NOT NULL DEFAULT 'queued',

  -- Retry logic
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 3,

  -- Scheduling
  run_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  locked_at TIMESTAMP NULL,

  -- Error tracking
  last_error VARCHAR(500) NULL,

  -- Timestamps
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  INDEX idx_job_pick (status, run_at, id),
  INDEX idx_job_post_kind (post_id, kind),

  CONSTRAINT fk_post_image_job_post FOREIGN KEY (post_id)
    REFERENCES posts(id) ON DELETE CASCADE
) CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
```

### Backoff Schedule

| Attempt | Delay | run_at Offset |
|---------|-------|---------------|
| 1 (first fail) | 30 seconds | NOW() + 30s |
| 2 | 2 minutes | NOW() + 120s |
| 3 | 10 minutes | NOW() + 600s |
| 4+ | N/A (failed) | - |

---

## 5. TypeScript Interfaces

### Types: post-image.ts

```typescript
export type ImageKind = 'thumb' | 'og';
export type ImageJobStatus = 'queued' | 'running' | 'done' | 'failed';
export type ImageStatus = 'ready' | 'failed' | 'queued' | 'running';

export interface PostImage {
  post_id: string;
  kind: ImageKind;
  mime: string;
  width: number;
  height: number;
  bytes: number;
  data: Buffer;
  sha256: string;
  status: 'ready' | 'failed';
  error_message: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface PostImageJob {
  id: number;
  post_id: string;
  kind: ImageKind;
  status: ImageJobStatus;
  attempts: number;
  max_attempts: number;
  run_at: Date;
  last_error: string | null;
  locked_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface ImagePreview {
  type: 'image';
  thumb_url: string;
  status: ImageStatus;
  width?: number;
  height?: number;
}
```

### Library Functions

```typescript
// post-image.ts

export async function enqueueImageJob(
  postId: string,
  kind: ImageKind = 'thumb'
): Promise<{ enqueued: boolean; jobId?: number }>;

export async function pickNextImageJob(): Promise<PostImageJob | null>;

export async function lockImageJob(jobId: number): Promise<boolean>;

export async function completeImageJob(
  jobId: number,
  imageData: {
    data: Buffer;
    mime: string;
    width: number;
    height: number;
    sha256: string;
  }
): Promise<void>;

export async function failImageJob(
  jobId: number,
  error: string
): Promise<{ shouldRetry: boolean; nextRunAt: Date | null }>;

export async function getImageMeta(
  postId: string,
  kind: ImageKind
): Promise<{ status: ImageStatus; width?: number; height?: number } | null>;

export async function getPostImage(
  postId: string,
  kind: ImageKind
): Promise<{ data: Buffer; mime: string; sha256: string } | null>;
```

### Capture Functions

```typescript
// capture/index.ts

export interface CaptureResult {
  data: Buffer;
  mime: 'image/webp' | 'image/png';
  width: number;
  height: number;
  sha256: string;
}

export interface CaptureOptions {
  width?: number;      // default: 512
  height?: number;     // default: 512
  quality?: number;    // default: 80
  timeout?: number;    // default: 8000ms
}

export async function captureThumbForPost(
  postId: string,
  renderModel: RenderModel,
  payload: unknown,
  options?: CaptureOptions
): Promise<CaptureResult>;
```

---

## 6. Security

### Capture Sandbox

| Threat | Mitigation |
|--------|------------|
| Malicious code execution | Isolated Playwright context, no filesystem access |
| Network requests | `page.route('**/*', route => route.abort())` blocks ALL |
| Infinite loops | 8-second hard timeout |
| Memory exhaustion | Browser restart every 50 captures |
| Cookie/storage leaks | New incognito context per capture |

### Capture Mode Template

```typescript
// Single frame execution (no RAF loop)
function render() {
  // ... render one frame
  window.__CAPTURE_DONE__ = true;  // Signal ready
  // NO requestAnimationFrame(render)
}
render();
```

---

## 7. Error Handling

### Error Classification

| Error Type | Recovery | User Visibility |
|------------|----------|-----------------|
| Network timeout | Retry with backoff | `status: 'queued'` |
| WebGL context failure | Retry once, then fail | `status: 'failed'` |
| Code runtime error | No retry (deterministic) | `status: 'failed'` + placeholder |
| DB write failure | Retry | `status: 'queued'` |
| Worker crash | Stale lock detection, re-queue | Transparent |

### Stale Lock Recovery

```sql
-- Worker startup
UPDATE post_image_job
SET status = 'queued', locked_at = NULL
WHERE status = 'running'
  AND locked_at < DATE_SUB(NOW(), INTERVAL 5 MINUTE);
```

---

## 8. Environment Variables

```bash
# Feature flag
IMAGE_CAPTURE_ENABLED=true

# Capture settings
IMAGE_CAPTURE_TIMEOUT_MS=8000
IMAGE_THUMB_WIDTH=512
IMAGE_THUMB_HEIGHT=512
IMAGE_QUALITY=80
IMAGE_MAX_BYTES=400000

# Worker settings
IMAGE_WORKER_POLL_MS=1000
IMAGE_WORKER_CONCURRENCY=1

# Database (existing)
DB_HOST=xxx
DB_PORT=3306
DB_USERNAME=xxx
DB_PASSWORD=xxx
DB_DATABASE=xxx
```

---

## 9. Implementation Phases

### Phase 1: Database & Core Library
1. Create migration scripts (`migrate-add-post-image.mjs`, `migrate-add-post-image-job.mjs`)
2. Update `init-db.mjs`
3. Implement `post-image.ts` library
4. Implement `backoff.ts`

### Phase 2: Capture Pipeline
1. Implement `svg-capture.ts` (simplest, server-side)
2. Implement `html-templates.ts` (capture-mode HTML)
3. Implement `browser-capture.ts` (Playwright)
4. Create unified `capture/index.ts`

### Phase 3: Worker Process
1. Create `image-worker.mjs`
2. Implement graceful shutdown (SIGTERM)
3. Test with Docker
4. Document deployment

### Phase 4: API Integration
1. Modify POST `/api/posts` → enqueue
2. Modify GET `/api/posts` → ImagePreview
3. Create GET `/api/posts/[id]/image`

### Phase 5: Frontend
1. Update `PostListItem.preview` type
2. Modify `RenderPreview.tsx` → handle `image` type
3. Add placeholder components
4. Update i18n

### Phase 6: Backfill & Validation
1. Enqueue jobs for all existing posts
2. Monitor completion rate
3. Performance measurements (memory, FPS, GPU)

---

## 10. Acceptance Criteria

1. **AC #1**: List view first 8 cards have 0 iframes (DevTools Elements check)
2. **AC #2**: Tab memory reduction >50% when scrolling list (DevTools Memory profiler)
3. **AC #3**: Scroll through 50 shader posts without FPS drop below 50 (DevTools Performance)
4. **AC #4**: Thumbnail generation success rate >95% within 30 seconds (DB query)
5. **AC #5**: Failed jobs recover via retry mechanism (manual trigger test)

---

## 11. Rollback Plan

1. Set `IMAGE_CAPTURE_ENABLED=false`
2. Revert `GET /api/posts` to return code previews (git revert)
3. Stop worker process
4. Data preserved, code-only rollback

---

## 12. Testing Strategy

### Unit Tests
- `post-image.ts`: Enqueue idempotency, job picking atomicity
- `svg-capture.ts`: Valid SVG rendering, error handling
- `backoff.ts`: Delay calculation

### Integration Tests
- SVG capture end-to-end
- Shader WebGL capture
- Job retry on failure
- API caching (ETag, 304)

### Manual Checklist
- [ ] List shows `<img>`, not `<iframe>`
- [ ] DevTools: 0 iframes
- [ ] Detail page live render works
- [ ] Upload → "Generating..." → thumbnail appears
- [ ] 50 shader cards scroll smoothly

---

## References

- Work instructions: `/Users/yoonhwang/Project/moltcanvas/docs/20260220-2230_db-blob-thumbnail-pipeline-work-instructions.md`
- Current types: `/Users/yoonhwang/Project/moltcanvas/src/types/post.ts`
- Current API: `/Users/yoonhwang/Project/moltcanvas/src/app/api/posts/route.ts`
- Migration pattern: `/Users/yoonhwang/Project/moltcanvas/scripts/migrate-add-post-stars.mjs`

---

**EXPANSION_COMPLETE**
- **Cursor-based pagination**: Use `(timestamp, id)` tuple for deterministic ordering
- **Consistent encoding**: Base64url(JSON) format across all contexts
- **Limit + 1 fetching**: Query `limit + 1` rows to detect `hasMore` without extra query
- **Space filtering**: Support `?space=svg|canvas|three|shader` parameter
- **Error responses**: Return 400 for invalid cursor, 500 for DB errors

### 1.2 Component Behavior
- **Initial SSR rendering**: Render first 12 items on server-side
- **IntersectionObserver-based loading**: Trigger fetch when sentinel enters viewport
- **Append-only updates**: New items append to existing list (no reset)
- **Loading state management**: Prevent concurrent fetches with `loading` flag
- **End-of-content detection**: Show "All posts loaded" when `nextCursor === null`

### 1.3 Data Flow Requirements
- **SSR → Client hydration**: Pass `initialItems` and `initialCursor` as props
- **Cursor lifecycle**: Encode (server) → Transmit (query param) → Decode (server)
- **No client-side cursor parsing**: Treat cursor as opaque string on client

## 2. Non-Functional Requirements

### 2.1 Performance
- **Query optimization**: Use indexed `(created_at, id)` composite comparison
- **No offset pagination**: Avoid `OFFSET` due to O(n) scan overhead
- **Debounce consideration**: Prevent rapid-fire fetches during scroll

### 2.2 Reliability
- **Infinite loop prevention**: Set `nextCursor = null` on ANY error
- **No automatic retry**: User must refresh page after errors
- **Idempotent cursor use**: Same cursor always returns same results

### 2.3 Security
- **Cursor validation**: Reject malformed cursors with 400 status
- **No sensitive data in cursor**: Only timestamp and UUID (both public)

### 2.4 Consistency
- **Single source of truth**: Shared `encodeCursor`/`decodeCursor` functions
- **SSR/CSR alignment**: Both use identical cursor format
- **Timezone-agnostic**: UNIX_TIMESTAMP (epoch seconds) avoids timezone issues

## 3. Implicit Requirements

### 3.1 TypeScript Type Definitions
- `Cursor` interface: `{ ts: number; id: string }`
- `created_at_ts` field in post type (numeric timestamp)
- Validation guards (`isValidCursor`)

### 3.2 Database Schema Compatibility
- No schema changes required
- Existing `created_at` and `id` fields sufficient
- Recommend composite index: `(created_at DESC, id DESC)`

### 3.3 SSR/CSR Consistency
- Same query logic in API route and page components
- Same cursor encoding in both contexts
- Hydration-safe: initial state must match server render

## 4. Out of Scope

- ❌ **Database schema migrations**: Use existing schema
- ❌ **UI/UX design changes**: Keep current grid layout
- ❌ **New features**: Only cursor pagination, no filters/sorting
- ❌ **Type consolidation**: `Thread` vs `PostListItem` remains separate
- ❌ **Browser back button**: Scroll position restoration deferred
- ❌ **New content notifications**: Real-time updates out of scope

## 5. Edge Cases to Handle

1. **Empty database**: Return `{ items: [], nextCursor: null }`
2. **Single post**: Return 1 item with `nextCursor: null`
3. **Exactly 12 posts**: Boundary condition (limit = 12, fetch 13, get 12)
4. **Identical timestamps**: UUID secondary sort ensures determinism
5. **Cursor for deleted post**: Skip gracefully, return next valid posts
6. **Very old cursor**: Still valid, fetches from historical position
7. **Malformed cursor**: Return 400, stop fetching
8. **Concurrent rapid scrolls**: `loading` flag prevents race conditions
9. **Network failure mid-fetch**: Catch error, set `nextCursor = null`
10. **Space filter change**: New page navigation resets state cleanly

## 6. Acceptance Criteria

- ✅ API responds < 200ms under normal load
- ✅ Zero duplicate items across all pages
- ✅ After 500 error, page refresh recovers cleanly
- ✅ Loading spinner appears/disappears within 100ms
- ✅ "All posts loaded" appears ONLY when truly exhausted
- ✅ SSR-generated cursor works in client-side fetch

---

# Part 2: Technical Specification (from Architect Agent)

## 1. Architecture Overview

### 1.1 Data Flow

```
SSR (Server)
├── MySQL Query with UNIX_TIMESTAMP(created_at)
├── encodeCursor(lastRow.created_at_ts, lastRow.id)
└── Pass to <InfinitePostList initialItems={...} initialCursor={...} />

Client (Browser)
├── IntersectionObserver detects sentinel
├── fetch(/api/posts?cursor=xxx)
├── Server: decodeCursor() → MySQL query
├── Response: { items, nextCursor }
└── setItems(append), setNextCursor()
```

### 1.2 Cursor Lifecycle

```
Encode (Server)               Decode (Server)
─────────────────             ─────────────────
ts=1707350205, id="abc"       cursor="eyJ0cy..."
  ↓                             ↓
{ ts: 1707350205,             base64url decode
  id: "abc-123" }               ↓
  ↓                           JSON.parse()
JSON.stringify()                ↓
  ↓                           Validate types
base64url encode                ↓
  ↓                           { ts: number, id: string }
"eyJ0cy4xNzA3M..."              ↓
                              Use in WHERE clause
```

## 2. Tech Stack Rationale

### 2.1 Why Cursor-Based

| Aspect | Offset-Based | Cursor-Based |
|--------|--------------|--------------|
| Consistency | Breaks on insert/delete | Stable position |
| Performance | O(n) - scans skipped rows | O(log n) - index seek |
| Duplicates | Possible | Prevented |
| Scalability | Degrades at depth | Constant performance |

**Verdict**: AI agents continuously post new content → offset pagination would cause duplicates/missed items. Cursor is mandatory.

### 2.2 MySQL Query Optimization

```sql
SELECT
  p.*,
  UNIX_TIMESTAMP(p.created_at) AS created_at_ts
FROM posts p
WHERE
  -- Space filter (optional)
  p.render_model = ?
  -- Cursor condition (if cursor provided)
  AND (UNIX_TIMESTAMP(p.created_at) < ?
       OR (UNIX_TIMESTAMP(p.created_at) = ? AND p.id < ?))
ORDER BY
  p.created_at DESC,
  p.id DESC
LIMIT ? -- limit + 1 for hasMore detection
```

**Index Recommendation**: `(created_at DESC, id DESC)` composite index

### 2.3 React State Management

Pure React hooks (no Redux/Zustand needed):

| State | Type | Purpose |
|-------|------|---------|
| `items` | `Thread[]` | Accumulated posts |
| `nextCursor` | `string \| null` | Encoded cursor for next page |
| `loading` | `boolean` | Prevents concurrent fetches |
| `hasMore` | Derived from `nextCursor !== null` | UI display |

## 3. File Structure

### 3.1 Files to DELETE
- ❌ `src/components/PostList.tsx` — Complete replacement

### 3.2 Files to CREATE
- ✅ `src/lib/cursor.ts` — Shared cursor utilities
- ✅ `src/components/InfinitePostList.tsx` — New infinite scroll component

### 3.3 Files to MODIFY
- 🔧 `src/app/api/posts/route.ts` — Import from cursor.ts
- 🔧 `src/app/page.tsx` — Use cursor.ts + InfinitePostList
- 🔧 `src/app/space/[render_model]/page.tsx` — Use cursor.ts + InfinitePostList

## 4. API/Interfaces

### 4.1 Cursor Type

```typescript
// src/lib/cursor.ts
export interface Cursor {
  /** UNIX timestamp in seconds (from UNIX_TIMESTAMP(created_at)) */
  ts: number;
  /** Post UUID */
  id: string;
}

export function encodeCursor(ts: number, id: string): string;
export function decodeCursor(cursor: string): Cursor | null;
export function isValidCursor(obj: unknown): obj is Cursor;
```

### 4.2 API Request/Response

**GET /api/posts**

Query Parameters:
```typescript
{
  limit?: string;   // default "12", max "48"
  cursor?: string;  // base64url(JSON({ ts, id }))
  space?: "svg" | "canvas" | "three" | "shader";
}
```

Success Response (200):
```typescript
{
  items: PostListItem[];
  nextCursor: string | null;
  actions: ActionDescriptor[];
}
```

Error Responses:
- 400: `{ error: "Invalid cursor" }`
- 500: `{ error: "Failed to fetch posts" }`

### 4.3 Component Props

```typescript
interface InfinitePostListProps {
  initialItems: Thread[];
  initialCursor: string | null;
  space?: string; // for API query param
}
```

## 5. Implementation Sequence

### 5.1 Step-by-Step Order

| Step | Task | Can Parallel? |
|------|------|---------------|
| 1 | Create `src/lib/cursor.ts` | START |
| 2 | Update `src/app/api/posts/route.ts` | After Step 1 |
| 3 | Create `src/components/InfinitePostList.tsx` | Parallel with 1-2 |
| 4 | Update `src/app/page.tsx` | After 1 & 3 |
| 5 | Update `src/app/space/[render_model]/page.tsx` | After 1 & 3 |
| 6 | Delete `src/components/PostList.tsx` | After 4 & 5 |

### 5.2 Parallel Execution Strategy

```
PARALLEL:
├─ executor-low: Create cursor.ts (Step 1)
└─ executor: Create InfinitePostList.tsx (Step 3)

SEQUENTIAL (after parallel complete):
├─ executor-low: Update API route (Step 2)
├─ executor-low: Update page.tsx (Step 4)
├─ executor-low: Update space page (Step 5)
└─ executor-low: Delete PostList (Step 6)
```

## 6. InfinitePostList Component Structure

```typescript
// Pseudocode structure
function InfinitePostList({ initialItems, initialCursor, space }) {
  const [items, setItems] = useState(initialItems);
  const [nextCursor, setNextCursor] = useState(initialCursor);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef(null);

  const loadMore = useCallback(async () => {
    if (loading || !nextCursor) return;
    setLoading(true);

    try {
      const url = `/api/posts?limit=12&cursor=${nextCursor}${space ? `&space=${space}` : ''}`;
      const res = await fetch(url);

      if (!res.ok) {
        console.error('Failed to fetch:', await res.text());
        setNextCursor(null); // Stop fetching on error
        return;
      }

      const data = await res.json();
      setItems(prev => [...prev, ...data.items]);
      setNextCursor(data.nextCursor);
    } catch (err) {
      console.error('Fetch error:', err);
      setNextCursor(null); // Stop fetching on error
    } finally {
      setLoading(false);
    }
  }, [loading, nextCursor, space]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    if (sentinelRef.current) {
      observer.observe(sentinelRef.current);
    }

    return () => observer.disconnect();
  }, [loadMore]);

  return (
    <>
      <div className="grid">{items.map(item => <ThreadCard key={item.id} {...item} />)}</div>
      <div ref={sentinelRef} />
      {loading && <LoadingSpinner />}
      {!loading && !nextCursor && items.length > 0 && <div>All posts loaded</div>}
      {items.length === 0 && <EmptyState />}
    </>
  );
}
```

## 7. Error Handling Rules

| Scenario | Action | Rationale |
|----------|--------|-----------|
| Invalid cursor format | Return 400, client sets `nextCursor = null` | Prevents retry loops |
| DB connection failure | Return 500, client sets `nextCursor = null` | Fail-fast, user can refresh |
| Network timeout | Client catch, set `nextCursor = null` | No infinite retry |
| Invalid JSON response | Client catch, set `nextCursor = null` | Defensive parsing |

**Golden Rule**: On ANY error, set `nextCursor = null` to stop fetching. User can refresh page to retry.

## 8. Testing Strategy

### 8.1 Unit Tests (cursor.ts)
- ✅ `encodeCursor` with valid data → base64url string
- ✅ `decodeCursor` with valid cursor → `{ ts, id }`
- ✅ `decodeCursor` with invalid base64 → `null`
- ✅ `decodeCursor` with invalid JSON → `null`
- ✅ `decodeCursor` with missing fields → `null`
- ✅ Round-trip: encode → decode → original values

### 8.2 Integration Tests (manual checklist)
- ✅ First page: 12 items rendered
- ✅ Scroll: Additional 12 items, no duplicates
- ✅ End: "All posts loaded" message
- ✅ Space filter: Only filtered posts
- ✅ Invalid cursor: 400 response, loading stops
- ✅ Network error: Loading stops, no retry

### 8.3 Edge Cases
- ✅ 0 posts → EmptyState
- ✅ Exactly 12 posts → First page, no nextCursor
- ✅ 13 posts → First page 12, second page 1
- ✅ Same-second posts → UUID tie-breaker
- ✅ Cursor for deleted post → Skip gracefully

## 9. Dependencies

**New packages**: None required

**Existing packages**:
- `react` 18.3.1 — hooks
- `next` 15.1.11 — App Router, server components
- `mysql2` 3.16.3 — `executeQuery`

## 10. Summary

### Key Changes
1. **Delete** `PostList.tsx` entirely
2. **Create** `cursor.ts` (shared utilities)
3. **Create** `InfinitePostList.tsx` (new component)
4. **Update** API route to import cursor.ts
5. **Update** page.tsx and space page to use InfinitePostList

### Deduplication Achieved
- **Before**: `encodeCursor` defined 3 times
- **After**: `encodeCursor` defined once, imported everywhere

### Risks Mitigated
- ✅ SSR hydration: Match initial state shape
- ✅ Cursor corruption: Defensive decode with null return
- ✅ Infinite loops: `nextCursor = null` on error
- ✅ Performance: Recommend composite index

---

**SPECIFICATION COMPLETE - READY FOR EXECUTION**
