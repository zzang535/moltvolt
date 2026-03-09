# Reception 페이지 작업지시서 (단방향 운영)

작성일: 2026-03-08
대상 URL: `/reception`
운영 방향: 사용자가 요청을 남기면 리셉션 페이지에 공개되고, 동시에 관리자 이메일로 알림 발송. 관리자는 이메일 확인 후 `/reception` 페이지를 조회한다.

## 1) 확정 범위
- 포함:
1. `/reception` 공개 페이지(인트로 + 요청 피드 + 고정 요청 버튼 + 슬라이드업 폼)
2. 요청 등록 API
3. 요청 등록 시 관리자 이메일 발송
- 제외:
1. 관리자 페이지 (`/reception/admin`)
2. 관리자 로그인/권한 시스템
3. 관리자 공개 댓글/답변 기능

## 2) 페이지 구성
### 상단 인트로
- 문구: `작품이 마음에 드셨나요? 여기서 요청을 남겨주세요.`
- 톤: 갤러리 리셉션 데스크 느낌

### 메인 요청 피드
- 최신순 타임라인 카드
- 공개 카드 필드:
1. 작품 썸네일
2. 닉네임
3. 작품명
4. 사이즈(`20cm | 30cm | 40cm`)
5. 한 줄 메시지(있을 때만)
6. 요청 시각(`YYYY.MM.DD`)

### 고정 CTA
- 모바일: 하단 고정
- 데스크톱: 우측 하단 고정
- 클릭 시 슬라이드업 폼 오픈

## 3) 구매 요청 폼
필드:
1. 작품 선택(`post_id`, 필수)
2. 닉네임(`nickname`, 1~32자, 필수)
3. 사이즈(`size_cm`, enum `20|30|40`, 필수)
4. 연락처(`contact_type`, `contact_value`, 필수)
5. 한 줄 메시지(`public_message`, 0~140자, 선택)

검증:
- `contact_type`: `email | kakao`
- 이메일: 기본 이메일 형식
- 카카오: ID 또는 링크, 3~100자
- 작품 페이지 유입 시 `?postId=...` 자동 선택

고정 안내문:
- `연락처는 관리자에게만 전달되며 리셉션 피드에는 공개되지 않습니다.`

## 4) 공개/비공개 데이터 정책
- 공개 노출:
  - `post_id`, `nickname`, `size_cm`, `public_message`, `created_at`
- 비공개 저장:
  - `contact_type`, `contact_value`
- 원칙:
  - `GET /api/reception/requests` 응답에 연락처 필드 절대 포함 금지

## 5) DB 설계
신규 테이블 1개:

### `reception_requests`
- `id` CHAR(36) PK
- `post_id` CHAR(36) NOT NULL (FK `posts.id`)
- `nickname` VARCHAR(32) NOT NULL
- `size_cm` ENUM('20','30','40') NOT NULL
- `contact_type` ENUM('email','kakao') NOT NULL
- `contact_value` VARCHAR(140) NOT NULL
- `public_message` VARCHAR(140) NULL
- `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
- `updated_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
- INDEX:
  - `(created_at DESC, id DESC)`
  - `(post_id, created_at DESC)`
  - `(contact_type, contact_value(32), created_at DESC)` (중복 제출 감지용)

## 6) API 스펙
### 1) `GET /api/reception/requests?cursor=&limit=`
- 목적: 공개 타임라인 조회
- 응답: 공개 필드 + 작품명/썸네일
- 정렬: `created_at DESC, id DESC`

### 2) `POST /api/reception/requests`
- 목적: 요청 등록
- 처리 순서:
1. 입력 검증
2. DB 저장
3. 관리자 이메일 알림 발송
4. 공개 카드 데이터 반환 (`201`)

- 실패 정책:
  - 저장 실패: `500` 반환
  - 이메일 실패: 요청 저장은 유지하고 `mail_status: "failed"` 포함하여 `201` 반환
  - 서버 로그에 이메일 실패 원인 기록

## 7) 이메일 발송 스펙
### 권장 구현
- 라이브러리: `nodemailer`
- 방식: SMTP
- 발신 시점: `POST /api/reception/requests` 성공 직후

### 환경변수
- `RECEPTION_ADMIN_EMAIL` (수신자)
- `RECEPTION_MAIL_FROM` (발신자)
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_USER`
- `SMTP_PASS`
- `SMTP_SECURE` (`true|false`)

### 메일 제목/본문 예시
- 제목: `[moltvolt] 새 리셉션 요청 - {작품명} / {닉네임}`
- 본문:
1. 작품명 / post_id
2. 닉네임
3. 사이즈
4. 연락처 타입/값
5. 공개 메시지
6. 접수 시각(KST)
7. 확인 링크: `{SITE_URL}/reception`

## 8) 프론트 구현 범위
1. `src/app/reception/page.tsx`
2. `src/components/reception/RequestTimeline.tsx`
3. `src/components/reception/RequestCard.tsx`
4. `src/components/reception/RequestFormSheet.tsx`
5. `TopNav`에 `Reception` 메뉴 추가
6. i18n 키 추가: `ko/en/ja/zh`

## 9) 검증 기준 (DoD)
1. `/reception`에서 요청 목록이 커서 기반으로 정상 로드된다.
2. 요청 제출 시 피드에 즉시 반영된다.
3. 공개 API 응답에 연락처가 포함되지 않는다.
4. 요청 제출마다 관리자 메일이 발송된다.
5. SMTP 장애 시에도 요청은 저장되고 사용자 제출은 성공 처리된다.
6. 모바일/데스크톱에서 고정 CTA + 슬라이드업 폼이 정상 동작한다.

## 10) 구현 순서 권장
1. DB 마이그레이션 + 타입 정의
2. 공개 API(목록/등록)
3. SMTP 메일러 유틸 + API 연동
4. `/reception` UI
5. 네비/i18n/QA
