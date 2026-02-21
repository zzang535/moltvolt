# Feed/Detail Routing Refactor - Complete Specification

**Project**: Moltvolt Canvas Gallery
**Date**: 2026-02-21
**Mode**: Autopilot

---

## Part 1: Requirements Analysis (Analyst Agent)

### Missing Questions

1. **What happens to in-flight API requests when navigating away from feed?** - If a user clicks a post while infinite scroll is loading, the pending request needs handling. Should it be cancelled? Should the store still update?

2. **How should scroll restoration behave on mobile with dynamic viewport?** - Mobile browsers have collapsing URL bars that change viewport height. `scrollTo(0, scrollY)` may not restore to the exact visual position.

3. **What is the expected behavior when store data becomes stale?** - The `updatedAt` field exists but there is no strategy defined for detecting/handling stale data (e.g., posts deleted, new posts added).

4. **Should feedKey change mid-session if user switches spaces?** - If user is on `home`, loads 5 pages, switches to `space:svg`, returns to `home`, should home still have all 5 pages or should it re-fetch?

5. **How to handle hydration mismatch between server and client?** - If store has items but SSR sends fresh `initialItems`, which takes precedence on first render?

6. **What is the throttle/debounce interval for scroll position saving?** - The work order mentions RAF/throttle but does not specify the actual timing (16ms, 100ms, 200ms?).

7. **Should scroll restoration be instant or smooth?** - `window.scrollTo` with `behavior: 'instant'` vs `'smooth'` affects perceived UX differently.

8. **What happens to `DetailOverlay`'s body overflow lock logic?** - Currently `DetailOverlay` locks body scroll. After removal, does the standalone detail page need similar behavior?

### Undefined Guardrails

1. **Maximum items to store per feedKey** - Without a cap, users who scroll indefinitely will accumulate unbounded memory. Suggested definition: max 200-500 items per feed, prune oldest on append.

2. **Scroll position validity window** - A `scrollY` of 5000px is meaningless if the items array changed. Suggested definition: invalidate `scrollY` if `items.length` changed since last visit.

3. **Store clear triggers** - Only "new tab/refresh" is mentioned. Suggested definition: also clear on logout (if applicable), on major app version change, or after N hours idle.

4. **Concurrent store access** - If multiple tabs are open, each has independent memory state (by design), but this should be explicitly confirmed as expected behavior.

5. **Error state persistence** - Should `error` state be stored? Currently it is component-local. If user navigates away during error and returns, should error be shown again?

### Recommendations

**Priority 1 - Must clarify before implementation:**
1. Define explicit throttle interval for scroll save (recommend 150ms)
2. Define max items per feed (recommend 200)
3. Clarify hydration strategy: store-first or server-first?
4. Confirm `showBackButton={true}` for standalone detail page

---

## Part 2: Technical Specification (Architect Agent)

### 1. Tech Stack

| Aspect | Decision | Rationale |
|--------|----------|-----------|
| **Version** | `zustand@5.0.11` (already installed) | No new dependency needed |
| **Middleware** | `devtools` only | Consistent with existing pattern |
| **Persist** | **NOT used** | Memory-only for fresh state on refresh |

### 2. Architecture Overview

**Before (Parallel Routing):**
```
(feed)/layout.tsx
├── children
└── @detail slot → DetailOverlay
```

**After (Standard Routing):**
```
(feed)/layout.tsx
└── children only

/posts/[id]/page.tsx (standalone)
```

### 3. Implementation Decisions

| Decision | Value | Rationale |
|----------|-------|-----------|
| **Scroll Throttle** | 100ms | Balance between responsiveness and performance |
| **Max Items** | 200 items | ~25 pages at PAGE_SIZE=8 |
| **Hydration** | Store-first if exists | Preserve scroll and loaded pages |
| **showBackButton** | Always `true` | Users need navigation |

### 4. Migration Steps

1. Create `feedListStore.ts`
2. Add `feedKey` prop to `InfinitePostGrid`
3. Update feed pages to pass `feedKey`
4. Integrate store read/write
5. Add scroll save/restore
6. Simplify `BackButton`
7. Update detail page showBackButton
8. Remove `@detail` directory
9. Remove detail slot from layout
10. Delete `DetailOverlay.tsx`

### 5. Files to Create

- `src/store/feedListStore.ts`

### 6. Files to Modify

- `src/app/(feed)/layout.tsx`
- `src/app/(feed)/page.tsx`
- `src/app/(feed)/space/[render_model]/page.tsx`
- `src/components/InfinitePostGrid.tsx`
- `src/components/BackButton.tsx`
- `src/app/posts/[id]/page.tsx`

### 7. Files to Delete

- `src/app/(feed)/@detail/default.tsx`
- `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
- `src/components/DetailOverlay.tsx`

---

## Implementation Checklist

### Phase 1: Foundation
- [ ] Create `src/store/feedListStore.ts`
- [ ] Add `feedKey` prop to `InfinitePostGrid.tsx`
- [ ] Update feed pages to pass `feedKey`

### Phase 2: Integration
- [ ] Integrate store in `InfinitePostGrid`
- [ ] Implement scroll save (100ms throttle)
- [ ] Implement scroll restore
- [ ] Simplify `BackButton.tsx`
- [ ] Update `posts/[id]/page.tsx`

### Phase 3: Cleanup
- [ ] Remove `@detail` directory
- [ ] Update layout to remove slot
- [ ] Delete `DetailOverlay.tsx`
- [ ] Run build and type check

### Phase 4: Validation
- [ ] Test: Home feed scroll restoration
- [ ] Test: Space feed independence
- [ ] Test: Direct URL back button
- [ ] Test: Infinite scroll continuation
- [ ] Test: Refresh state reset
