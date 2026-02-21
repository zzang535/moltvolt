# Implementation Plan: Feed/Detail Routing Refactor

**Project**: Moltvolt Canvas Gallery
**Date**: 2026-02-21
**Status**: Ready for execution

---

## Overview

This plan converts the parallel routing architecture (with `@detail` slot and `DetailOverlay`) to standard Next.js routing with Zustand-based feed state persistence. The goal is to preserve scroll position and loaded items when navigating between feed and detail pages.

### Key Changes
1. Create `feedListStore` for memory-based feed state persistence
2. Add scroll save/restore to `InfinitePostGrid`
3. Remove parallel routing infrastructure (`@detail`, `DetailOverlay`)
4. Update `BackButton` and detail page to always show back navigation

---

## Phase 1: Foundation (Create Store)

### Task 1.1: Create feedListStore

- **Executor**: `executor` (sonnet)
- **Parallel**: No (foundation for all subsequent work)
- **Files**: `src/store/feedListStore.ts` (create)
- **Requirements**:
  - Follow existing pattern from `postMetricsStore.ts`
  - Use `zustand@5.0.11` with `devtools` middleware only
  - NO `persist` middleware (memory-only by design)
  - Types:
    ```typescript
    type FeedKey = 'home' | `space:${RenderModel}`;

    interface FeedState {
      items: PostListItem[];
      nextCursor: string | null;
      scrollY: number;
      updatedAt: number;
    }

    interface FeedListStore {
      feeds: Record<FeedKey, FeedState | undefined>;
      setFeed: (key: FeedKey, state: Partial<FeedState>) => void;
      getFeed: (key: FeedKey) => FeedState | undefined;
      clearFeed: (key: FeedKey) => void;
      clearAll: () => void;
    }
    ```
  - Max 200 items per feed (prune oldest on append)
  - Expose selector hook: `useFeedState(key: FeedKey)`
- **Verification**:
  - TypeScript compiles without errors
  - Import works in a test component
  - Store actions work correctly (manual console test)

---

## Phase 2: Integration (Grid + Pages)

### Task 2.1: Add feedKey prop to InfinitePostGrid

- **Executor**: `executor` (sonnet)
- **Parallel**: Yes (can run with 2.2)
- **Depends on**: Task 1.1
- **Files**: `src/components/InfinitePostGrid.tsx`
- **Requirements**:
  - Add `feedKey: FeedKey` prop to component signature
  - Import `FeedKey` type from store
  - Update TypeScript interface
- **Verification**: TypeScript compiles, no runtime errors

### Task 2.2: Update feed pages to pass feedKey

- **Executor**: `executor-low` (haiku)
- **Parallel**: Yes (can run with 2.1)
- **Depends on**: Task 1.1
- **Files**:
  - `src/app/(feed)/page.tsx`
  - `src/app/(feed)/space/[render_model]/page.tsx`
- **Requirements**:
  - Home page: pass `feedKey="home"`
  - Space page: pass `feedKey={\`space:${model}\`}`
- **Verification**: Both pages render without errors

### Task 2.3: Integrate store in InfinitePostGrid

- **Executor**: `executor` (sonnet)
- **Parallel**: No (depends on 2.1, 2.2)
- **Depends on**: Tasks 2.1, 2.2
- **Files**: `src/components/InfinitePostGrid.tsx`
- **Requirements**:
  - On mount: check store for existing state with `feedKey`
  - If store has items AND `updatedAt` is recent: use store data
  - If store is empty OR stale: use `initialItems` from SSR
  - On `loadMore`: update store with merged items and new cursor
  - Add `updatedAt` tracking to detect staleness
  - Hydration strategy: store-first if exists (per spec)
  - Max items enforcement: prune to 200 if exceeds
- **Verification**:
  - Load page, scroll, navigate away, return - items preserved
  - Refresh page - fresh SSR data loads (store cleared)
  - TypeScript compiles

### Task 2.4: Implement scroll save with throttle

- **Executor**: `executor` (sonnet)
- **Parallel**: No (depends on 2.3)
- **Depends on**: Task 2.3
- **Files**: `src/components/InfinitePostGrid.tsx`
- **Requirements**:
  - Add scroll event listener on mount
  - Throttle scroll saves to 100ms (per spec)
  - Save `window.scrollY` to store under `feedKey`
  - Use `requestAnimationFrame` for smooth performance
  - Cleanup listener on unmount
- **Verification**:
  - Scroll position saved (check devtools/console)
  - Performance remains smooth (no jank)

### Task 2.5: Implement scroll restore

- **Executor**: `executor` (sonnet)
- **Parallel**: No (depends on 2.4)
- **Depends on**: Task 2.4
- **Files**: `src/components/InfinitePostGrid.tsx`
- **Requirements**:
  - On mount: if store has `scrollY` for `feedKey`, restore it
  - Use `behavior: 'instant'` (per spec decision)
  - Only restore if items array length matches stored length
  - Add small delay (50-100ms) to ensure DOM rendered
- **Verification**:
  - Navigate to detail, back button - scroll restored
  - Navigate via browser back - scroll restored
  - Items array change - scroll NOT restored (safety)

---

## Phase 3: Navigation Updates

### Task 3.1: Simplify BackButton

- **Executor**: `executor-low` (haiku)
- **Parallel**: Yes (can run with 3.2)
- **Depends on**: None (independent)
- **Files**: `src/components/BackButton.tsx`
- **Requirements**:
  - Keep current logic (referrer-based detection)
  - This is already correct per spec
  - No changes needed after review
- **Verification**: Existing behavior preserved

### Task 3.2: Update detail page showBackButton

- **Executor**: `executor-low` (haiku)
- **Parallel**: Yes (can run with 3.1)
- **Depends on**: None (independent)
- **Files**: `src/app/posts/[id]/page.tsx`
- **Requirements**:
  - Change `showBackButton={false}` to `showBackButton={true}` (line 73)
  - Per spec: always show back button for user navigation
- **Verification**: Back button visible on detail page

---

## Phase 4: Cleanup (Remove Parallel Routing)

### Task 4.1: Remove @detail directory

- **Executor**: `executor-low` (haiku)
- **Parallel**: Yes (can run with 4.2, 4.3)
- **Depends on**: Phases 1-3 complete
- **Files to DELETE**:
  - `src/app/(feed)/@detail/default.tsx`
  - `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
  - `src/app/(feed)/@detail/` directory
- **Requirements**:
  - Remove entire `@detail` directory
  - Verify no imports depend on these files
- **Verification**: Build succeeds without these files

### Task 4.2: Update layout to remove detail slot

- **Executor**: `executor-low` (haiku)
- **Parallel**: Yes (can run with 4.1, 4.3)
- **Depends on**: Phases 1-3 complete
- **Files**: `src/app/(feed)/layout.tsx`
- **Requirements**:
  - Remove `detail: ReactNode` from props
  - Remove `{detail}` from JSX
  - Simplify to:
    ```tsx
    export default function FeedLayout({ children }: { children: ReactNode }) {
      return <div className="relative">{children}</div>;
    }
    ```
- **Verification**: Layout renders correctly

### Task 4.3: Delete DetailOverlay component

- **Executor**: `executor-low` (haiku)
- **Parallel**: Yes (can run with 4.1, 4.2)
- **Depends on**: Phases 1-3 complete
- **Files to DELETE**: `src/components/DetailOverlay.tsx`
- **Requirements**:
  - Remove the file
  - Verify no remaining imports
- **Verification**: Build succeeds, no import errors

---

## Phase 5: Validation

### Task 5.1: Run full build and type check

- **Executor**: `build-fixer` (sonnet)
- **Parallel**: No (validation step)
- **Depends on**: Phase 4 complete
- **Commands**:
  ```bash
  npm run build
  npx tsc --noEmit
  ```
- **Requirements**:
  - Zero TypeScript errors
  - Build completes successfully
  - No missing imports or exports
- **Verification**: Exit code 0 for both commands

### Task 5.2: Manual test scenarios

- **Executor**: `qa-tester` (sonnet)
- **Parallel**: No (requires running app)
- **Depends on**: Task 5.1 passes
- **Test Plan**:
  1. **Home feed scroll restoration**
     - Load home, scroll down 3 pages
     - Click a post, view detail
     - Click back button
     - Expected: Return to exact scroll position
  2. **Space feed independence**
     - Load `/space/svg`, scroll down
     - Navigate to `/space/canvas`
     - Return to `/space/svg`
     - Expected: SVG scroll position preserved
  3. **Direct URL back button**
     - Open `/posts/{id}` directly (paste URL)
     - Click back button
     - Expected: Navigate to home `/`
  4. **Infinite scroll continuation**
     - Load home, scroll 3 pages
     - Navigate to detail and back
     - Continue scrolling
     - Expected: Loading continues from page 4
  5. **Refresh state reset**
     - Load home, scroll 3 pages
     - Refresh browser
     - Expected: Back to page 1 (fresh SSR)
- **Verification**: All 5 scenarios pass

---

## Dependencies Summary

```
Phase 1:
  Task 1.1 ─────────────────────────────────────────┐
                                                    │
Phase 2:                                            │
  Task 2.1 ◄──────────────────┬─────────────────────┤
  Task 2.2 ◄──────────────────┤                     │
                              │                     │
  Task 2.3 ◄──────────────────┴─────────────────────┘
       │
  Task 2.4 ◄──┘
       │
  Task 2.5 ◄──┘

Phase 3 (parallel with Phase 2 completion):
  Task 3.1 ──────┬── (independent)
  Task 3.2 ──────┘

Phase 4 (after Phases 1-3):
  Task 4.1 ──────┬── (parallel cleanup)
  Task 4.2 ──────┤
  Task 4.3 ──────┘

Phase 5:
  Task 5.1 ◄────── Phase 4 complete
       │
  Task 5.2 ◄──────┘
```

### Parallelization Opportunities

| Tasks | Can Run in Parallel |
|-------|---------------------|
| 2.1, 2.2 | Yes (both just add feedKey) |
| 3.1, 3.2 | Yes (independent files) |
| 4.1, 4.2, 4.3 | Yes (all deletions) |

---

## Success Criteria

### Must Pass
- [ ] All TypeScript types compile without errors
- [ ] `npm run build` succeeds
- [ ] No console errors in browser
- [ ] All 5 manual test scenarios pass
- [ ] Back button works from direct URL access
- [ ] Scroll position restores correctly

### Performance Targets
- [ ] Scroll save throttled at 100ms (no jank)
- [ ] Store memory bounded (max 200 items per feed)
- [ ] No hydration mismatches

### Code Quality
- [ ] Store follows existing pattern from `postMetricsStore.ts`
- [ ] No hardcoded strings (feedKey properly typed)
- [ ] Proper cleanup of event listeners

---

## Rollback Plan

If issues discovered post-deployment:

1. **Git revert**: Single commit per phase allows targeted rollback
2. **Feature flag**: Could add `NEXT_PUBLIC_USE_STANDARD_ROUTING` env var
3. **Parallel routing restore**: Files will be in git history

---

## Files Summary

### Create (1 file)
- `src/store/feedListStore.ts`

### Modify (5 files)
- `src/app/(feed)/layout.tsx`
- `src/app/(feed)/page.tsx`
- `src/app/(feed)/space/[render_model]/page.tsx`
- `src/components/InfinitePostGrid.tsx`
- `src/app/posts/[id]/page.tsx`

### Delete (3 files)
- `src/app/(feed)/@detail/default.tsx`
- `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
- `src/components/DetailOverlay.tsx`

---

## Estimated Execution

| Phase | Tasks | Executor Tier | Parallel? | Est. Time |
|-------|-------|---------------|-----------|-----------|
| 1 | 1 | sonnet | No | 5 min |
| 2 | 5 | sonnet/haiku | Partial | 15 min |
| 3 | 2 | haiku | Yes | 3 min |
| 4 | 3 | haiku | Yes | 3 min |
| 5 | 2 | sonnet | No | 10 min |
| **Total** | **13** | - | - | **~35 min** |

---

## Notes for Executors

1. **Store pattern**: Copy structure from `postMetricsStore.ts` for consistency
2. **Throttle implementation**: Use `lodash-es/throttle` or manual RAF-based throttle
3. **Hydration**: Store state takes precedence over SSR `initialItems` if present
4. **i18n**: No new user-facing strings needed in this refactor
5. **BackButton**: Current implementation already handles referrer correctly
