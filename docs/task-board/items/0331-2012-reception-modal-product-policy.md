# 작업지시서: 소장 문의 모달 — 판매 정책 반영

**작성일:** 2026-03-31
**우선순위:** P1
**담당:** woz

---

## 배경

`agents/buzz/product/`에 판매 정책이 확정되었다.

- **LINEUP.md** — Object / Framed 2종 구성
- **PRICING.md** — 사이즈·구성별 가격 + 30부 한정 에디션
- **DNA.md** — 용지: 두리코 White Velvet 270g 단일

현재 reception 모달(`RequestFormSheet.tsx`)은 이 정책이 전혀 반영되지 않은 구 버전이다.
구매자가 모달에서 구성(Object/Framed)을 선택하고, 가격을 확인하고, 에디션 정책을 인지할 수 있어야 한다.

---

## 변경 사항

### 1. 구성(Product Type) 선택 필드 추가

구매자가 Object / Framed 중 하나를 선택한다.

| 구성 | 설명 |
|------|------|
| **Object** | 합판 아트. 액자 없이 독립된 오브젝트. 세울 수도, 놓을 수도 있음 |
| **Framed** | Object + 액자. 바로 걸 수 있는 전시 구성 |

**UI:** 2-column 버튼 토글 (사이즈 선택과 동일한 스타일)
**기본값:** Object
**위치:** 사이즈 선택 fieldset 바로 아래

---

### 2. 사이즈 + 구성 기준 가격 표시

사이즈 버튼에 가격을 직접 표기한다.

| 사이즈 | Object | Framed |
|--------|-------:|-------:|
| 15×15 cm | ₩29,000 | ₩39,000 |
| 20×20 cm | ₩39,000 | ₩59,000 ⭐ |
| 30×30 cm | ₩59,000 | ₩89,000 |

**구현 방식:**
- 사이즈 버튼 내부에 가격 표시 (예: `20 × 20 cm / ₩39,000`)
- 구성 선택(Object/Framed) 변경 시 가격 즉시 업데이트
- 20×20 Framed에는 ⭐ 또는 "추천" 뱃지

**가격표 상수 (컴포넌트 내 정의):**

```ts
const PRICE_MAP: Record<ReceptionSizeCm, Record<ReceptionProductType, number>> = {
  '15': { object: 29000, framed: 39000 },
  '20': { object: 39000, framed: 59000 },
  '30': { object: 59000, framed: 89000 },
};
```

---

### 3. 에디션 안내 텍스트

사이즈 안내 박스 내에 에디션 정책 1줄 추가.

> 모든 작품은 작품당 30부 한정 에디션입니다. 매진 시 해당 작품의 소장 문의가 종료됩니다.

위치: `sizeGuideOutro` 다음 줄

---

### 4. 사이즈 가이드 텍스트 수정

현재 사이즈별로 다른 용지(이노바/두리코/하네뮬레)가 표기되어 있으나, 실제 용지는 단일 규격이다.

**변경:**
```text
현재:
  15 cm · 이노바 Decor Smooth Art 210g
  20 cm · 두리코 White Velvet 270g
  30 cm · 하네뮬레 Fine Art Baryta 325g

변경 후:
  모든 사이즈: 두리코 White Velvet 270g
  (또는 "고급 파인아트지"로 통합 표기)
```

**구체적 수정 방향:** 3줄짜리 `sizeGuideLine15/20/30` 제거 또는 통합.
아래처럼 단일 문장으로 변경:

> 모든 사이즈는 정방형이며, 두리코 White Velvet 270g 파인아트지로 출력됩니다.

---

## 수정 대상 파일

| 파일 | 수정 내용 |
|------|----------|
| `src/types/reception.ts` | `ReceptionProductType = 'object' \| 'framed'` 추가, `CreateReceptionRequestBody`에 `product_type` 필드 추가, `ReceptionRequestPublicItem`에 `product_type` 추가 |
| `src/components/reception/RequestFormSheet.tsx` | 구성 선택 UI, 가격 표시 로직, 에디션 안내 |
| `src/i18n/ko.ts` | 신규 문자열 추가, sizeGuide 수정 |
| `src/i18n/en.ts` | 동일 (영문 버전) |
| `src/app/api/reception/requests/route.ts` | `product_type` 필드 검증 및 저장 |
| DB (`reception_requests` 테이블) | `product_type VARCHAR` 컬럼 추가 (마이그레이션) |

---

## i18n 추가 문자열 (ko.ts 기준)

```ts
// 추가
productTypeLabel: "구성",
productTypeObject: "Object",
productTypeFramed: "Framed",
productTypeObjectDesc: "합판 아트 · 세우거나 놓을 수 있음",
productTypeFramedDesc: "액자 포함 · 바로 걸 수 있음",
editionNotice: "작품당 30부 한정 에디션. 매진 시 소장 문의가 종료됩니다.",
recommendedBadge: "추천",

// 수정
sizeGuideIntro: "모든 사이즈는 정방형이며, 두리코 White Velvet 270g 파인아트지로 출력됩니다.",
// sizeGuideLine15/20/30 → 삭제 또는 합산 표기로 대체
sizeGuideOutro: "고급 인화 후 합판에 부착, 작품 보호 기준에 맞춰 마감됩니다.",
```

---

## API & DB

### DB 마이그레이션

```sql
ALTER TABLE reception_requests
ADD COLUMN product_type VARCHAR(10) NOT NULL DEFAULT 'object'
  CHECK (product_type IN ('object', 'framed'));
```

### API 검증 추가 (`route.ts`)

```ts
const VALID_PRODUCT_TYPES = ['object', 'framed'];

// body 파싱 후:
if (!VALID_PRODUCT_TYPES.includes(body.product_type)) {
  return NextResponse.json({ error: 'Invalid product_type' }, { status: 400 });
}
```

### 이메일 알림 업데이트

관리자에게 보내는 이메일에 `product_type` 포함:

```text
작품: {post_title}
구성: Object / Framed
사이즈: 20 × 20 cm
가격: ₩59,000
```

---

## UI 레이아웃 (모달 내 섹션 순서)

```text
1. 닉네임
2. 작품 선택 (dropdown)
3. [작품 썸네일 프리뷰]
4. 사이즈 선택 (버튼, 가격 포함)
   └─ 사이즈 안내 박스 (용지, 에디션 정책)
5. 구성 선택 (Object / Framed)    ← 신규
   └─ 구성 설명 (한 줄씩)
6. 연락처 타입 + 연락처
7. 한 줄 메시지
8. 제출
```

---

## 완료 조건

- [ ] `product_type` DB 컬럼 추가 및 마이그레이션 완료
- [ ] Object / Framed 구성 선택 버튼 UI 작동
- [ ] 사이즈 버튼에 가격 표시 (구성 변경 시 즉시 업데이트)
- [ ] 20×20 Framed "추천" 뱃지 표시
- [ ] 에디션 안내 문구 노출
- [ ] 사이즈 용지 안내 단일 표기로 수정
- [ ] API에 `product_type` 필드 저장
- [ ] 관리자 이메일에 구성·가격 정보 포함
- [ ] ko.ts / en.ts 문자열 업데이트

---

## 참고 파일

- `agents/buzz/product/LINEUP.md` — 구성 정의
- `agents/buzz/product/PRICING.md` — 가격표
- `agents/buzz/product/DNA.md` — 용지 및 물리 상품 스펙
- `src/components/reception/RequestFormSheet.tsx` — 현재 구현
- `src/types/reception.ts` — 타입 정의
