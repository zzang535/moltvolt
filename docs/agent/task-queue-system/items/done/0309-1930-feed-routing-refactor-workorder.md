# 피드/상세 라우팅 및 상태복구 리팩터링 작업지시서

## 목표
1. `@detail` 병렬 라우팅을 제거하고, 상세 진입을 일반 페이지 라우팅(`/posts/[id]`)으로 통일한다.
2. 피드 리스트 데이터와 스크롤 위치를 zustand 메모리 스토어에 저장하고, 뒤로오기 시 복구한다.
3. 새로고침/새 탭에서는 상태가 초기화되도록 `persist`는 사용하지 않는다.

## 현재 기준 파일
- `src/app/(feed)/layout.tsx`
- `src/app/(feed)/@detail/default.tsx`
- `src/app/(feed)/@detail/(.)posts/[id]/page.tsx`
- `src/components/InfinitePostGrid.tsx`
- `src/components/ThreadCard.tsx`
- `src/components/BackButton.tsx`
- `src/app/posts/[id]/page.tsx`
- `src/components/DetailOverlay.tsx`

## 구현 작업
### 1) 병렬 라우팅 제거
1. `src/app/(feed)/layout.tsx`에서 `detail` 슬롯 제거 후 `children`만 렌더링하도록 수정한다.
2. `src/app/(feed)/@detail` 디렉토리를 제거한다.
3. 오버레이 전용 컴포넌트 `src/components/DetailOverlay.tsx` 사용처 제거 후 정리한다.
4. `ThreadCard` 상세 링크는 일반 링크(`/posts/${id}`)만 사용하도록 유지하고, 오버레이 의존 동작은 제거한다.

### 2) 피드 상태 zustand 스토어 신설
1. `src/store/feedListStore.ts` 파일을 생성한다.
2. 상태를 `feedKey` 단위로 관리한다. (`home`, `space:svg`, `space:canvas` 등)
3. 저장 필드: `items`, `nextCursor`, `scrollY`, `updatedAt`.
4. 액션:
   - `hydrate(feedKey)`
   - `setItems(feedKey, items)`
   - `appendItems(feedKey, items)`
   - `setNextCursor(feedKey, cursor)`
   - `setScrollY(feedKey, y)`
   - `clear(feedKey)`
   - `clearAll()`
5. `persist`는 사용하지 않는다. (메모리 only)

### 3) InfinitePostGrid 연동
1. `InfinitePostGrid` props에 `feedKey`를 추가한다.
2. 초기 렌더 시 스토어 값이 있으면 스토어 값을 우선 사용하고, 없으면 서버 `initialItems`를 사용한다.
3. 무한스크롤 로딩 성공 시 스토어에도 동기화한다.
4. 스크롤 이벤트(RAF/throttle)로 `scrollY`를 스토어에 저장한다.
5. 마운트 시 `scrollY`가 있으면 `window.scrollTo(0, scrollY)`로 복원한다.
6. `nextCursor` 역시 스토어 기준으로 이어받아 재요청을 최소화한다.

### 4) 피드 페이지에 feedKey 전달
1. `src/app/(feed)/page.tsx`는 `feedKey="home"` 전달.
2. `src/app/(feed)/space/[render_model]/page.tsx`는 `feedKey={\`space:${model}\`}` 전달.

### 5) 상세 뒤로가기 로직 정리
1. `BackButton`의 `document.referrer` 분기를 제거한다.
2. 기본 동작은 `router.back()` 우선, 히스토리 부족 시 `router.push('/')` fallback으로 구성한다.
3. 일반 상세 페이지 `src/app/posts/[id]/page.tsx`의 뒤로가기 버튼 노출 정책을 확정한다. (권장: `showBackButton={true}`)

## 수용 기준 (DoD)
1. 피드 -> 상세 -> 뒤로가기 시 URL/화면 불일치 없이 피드로 정상 복귀한다.
2. 복귀 시 리스트 아이템(추가 로드분 포함)과 스크롤 위치가 복원된다.
3. 홈 피드와 스페이스 피드 상태가 서로 섞이지 않는다. (`feedKey` 분리)
4. 새로고침 또는 새 탭 진입 시 리스트/스크롤 상태가 초기화된다.
5. 병렬 라우팅 파일 제거 후 빌드/타입체크가 통과한다.

## 검증 시나리오
1. 홈 피드에서 3페이지 이상 로드 후 상세 진입/복귀, 스크롤 복원을 확인한다.
2. `space/svg`에서 별도로 로드 후 복귀, 홈 상태와 독립 동작을 확인한다.
3. 상세 URL 직접 진입 후 뒤로가기 버튼 동작(fallback `/`)을 확인한다.
4. 상태 복원 후 추가 무한스크롤 로드가 중복 없이 이어지는지 확인한다.
5. 새로고침 후 상태 초기화를 확인한다.

## 주의사항
1. `postMetricsStore`는 메트릭 전용으로 유지하고, 리스트 상태 저장 책임을 분리한다.
2. 스크롤 저장은 과도한 `set` 호출 방지를 위해 RAF/throttle을 적용한다.
3. 라우팅 변경 후 미사용 코드(`@detail`, `DetailOverlay`)를 반드시 정리한다.
