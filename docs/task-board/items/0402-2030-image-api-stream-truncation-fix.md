# 작업지시서: 이미지 API 응답 스트림 중간 끊김 수정

**작성일:** 2026-04-02
**우선순위:** P0
**담당:** woz

---

## 배경

`GET /api/posts/:id/image?kind=thumb` 엔드포인트에서 HTTP/2 스트림이 응답 도중 끊기는 현상 확인됨.

### 증상

- 서버가 `Content-Length: 422361` 헤더를 보낸 뒤, 실제로는 ~128KB만 전송하고 스트림 종료
- curl 에러: `HTTP/2 stream 1 was not closed cleanly: INTERNAL_ERROR (err 2)`
- 브라우저에서는 QUIC/HTTP2 계층 에러로 표시
- HTTP/3 비활성화해도 동일 재현 → Cloudflare가 아닌 origin 문제

### 핵심 코드 경로

| 파일 | 역할 |
|------|------|
| `src/app/api/posts/[id]/image/route.ts` | 이미지 서빙 라우트 핸들러 |
| `src/lib/post-image.ts` → `getPostImage()` | DB에서 이미지 blob 조회 |

### 현재 코드의 의심 포인트

```typescript
// route.ts:61-64
const arrayBuffer = image.data.buffer.slice(
  image.data.byteOffset,
  image.data.byteOffset + image.data.byteLength
) as ArrayBuffer;

return new NextResponse(arrayBuffer, { ... });
```

`Buffer.buffer.slice()`가 SharedArrayBuffer 또는 pool된 ArrayBuffer에서 잘못된 범위를 참조할 가능성.
Node.js Buffer는 내부적으로 큰 ArrayBuffer pool을 공유하므로, `.buffer`는 전체 pool을 가리킬 수 있다.

---

## 수정 계획

### Step 1: Buffer → Uint8Array 안전 복사 (가장 유력)

**가설:** `image.data.buffer`가 Node.js의 공유 ArrayBuffer pool을 참조하고, `.slice()` 범위가 의도와 다를 수 있다.

**수정:**

```typescript
// 안전한 복사
const uint8 = new Uint8Array(image.data);

return new NextResponse(uint8, {
  status: 200,
  headers: {
    'Content-Type': image.mime,
    'Content-Length': String(uint8.byteLength),
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
    'ETag': serverETag,
  },
});
```

**검증:**
```bash
curl -v -o /tmp/test-step1.png "https://www.moltvolt.xyz/api/posts/4788b1e1-6c5f-4faa-b35f-173a20819730/image?kind=thumb"
# 확인: content-length와 실제 수신 바이트 일치 여부
# 확인: HTTP/2 stream 에러 없이 정상 완료 여부
ls -la /tmp/test-step1.png  # 파일 크기 == Content-Length
```

**이 단계에서 해결되면 → Step 2~4 스킵, 바로 완료 처리**

---

### Step 2: Content-Length 제거 테스트

**가설:** NextResponse 내부에서 body를 chunked transfer로 보내는 게 더 안정적일 수 있다.

**수정:** Step 1 적용 상태에서 `Content-Length` 헤더만 제거하고 테스트.

**검증:**
```bash
curl -v -o /tmp/test-step2.png "https://www.moltvolt.xyz/api/posts/4788b1e1-6c5f-4faa-b35f-173a20819730/image?kind=thumb"
# transfer-encoding: chunked 여부 확인
# 완전한 파일 수신 확인
```

---

### Step 3: NextResponse → Response 교체

**가설:** NextResponse의 RSC 관련 래핑이 바이너리 응답에 부작용을 일으킬 수 있다. (`vary: RSC, Next-Router-State-Tree...` 헤더가 이미지 API에 붙는 것이 의심스러움)

**수정:**

```typescript
// NextResponse 대신 Web API Response 직접 사용
return new Response(uint8, {
  status: 200,
  headers: { ... },
});
```

**검증:** vary 헤더에서 RSC 관련 항목이 사라지는지 확인

---

### Step 4: Docker 환경 특이사항 점검

위 Step 1~3으로 해결 안 될 경우에만 진행.

- Docker 컨테이너 메모리 제한 확인 (`docker stats`)
- Node.js `--max-old-space-size` 설정 확인
- 대용량 blob 쿼리 시 mysql2 드라이버의 maxAllowedPacket 설정 확인
- Cloudflare proxy 타임아웃 설정 확인

---

## 테스트 매트릭스

| 항목 | 기대 결과 |
|------|----------|
| curl로 thumb 이미지 완전 수신 | content-length == 실제 파일 크기 |
| HTTP/2 stream 에러 없음 | curl exit code 0 |
| 브라우저에서 이미지 정상 표시 | 깨짐/로딩 실패 없음 |
| og 이미지도 동일 검증 | `?kind=og`도 정상 |
| 여러 포스트에서 재현 테스트 | 특정 포스트만의 문제가 아닌지 확인 |

---

## 완료 조건

- [ ] curl로 thumb/og 이미지 모두 완전 수신 (content-length == 실제 바이트)
- [ ] HTTP/2 stream 에러 없이 정상 종료
- [ ] 브라우저(Chrome, Safari)에서 이미지 정상 렌더링
- [ ] 최소 3개 이상의 서로 다른 포스트에서 검증
