# Trading Review — 매매 일지

주식·암호화폐 트레이딩의 진입/종료를 기록하고, 월별 손익과 승률을 캘린더로 추적하는 웹 앱입니다.
요구사항 원본은 [`trd.txt`](./trd.txt)(제품 PRD)와 [`prd.md`](./prd.md)(기술 TRD)에 있습니다.

## 기술 스택

| 영역 | 사용 기술 |
| --- | --- |
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Canvas | Konva.js + react-konva (차트 어노테이션 에디터) |
| Backend | Next.js Route Handlers (`/api/v1/*`) |
| Database | PostgreSQL 16 + Drizzle ORM (`drizzle-orm` / `node-postgres`) |
| Storage | 로컬 파일시스템 또는 Cloudflare R2 (`StorageDriver` 인터페이스로 추상화) |
| 정밀도 | decimal.js — 모든 금액/가격 연산은 `numeric(20, 8)` 기준 |

## 빠른 시작

```bash
cp .env.example .env
pnpm install
pnpm db:up          # PostgreSQL 컨테이너 기동 (localhost:5437)
pnpm db:migrate     # drizzle/ 의 마이그레이션 적용
pnpm db:seed        # 기본 사용자 + 진입 근거 태그 프리셋 10종
pnpm dev            # http://localhost:3100
```

> 포트는 로컬에서 이미 사용 중인 포트를 피해 잡혀 있습니다 — 앱 `3100`, DB `5437`.
> 변경하려면 `.env` 의 `DATABASE_URL`, `docker-compose.yml` 의 포트 매핑, `package.json` 의 `dev`/`start` 스크립트를 함께 수정하세요.

### 환경 변수 (`.env`)

| 키 | 설명 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 접속 문자열 |
| `SESSION_SECRET` | 세션 쿠키 서명 키(32자 이상). `openssl rand -base64 32` 로 생성합니다. 값을 바꾸면 기존 로그인 세션이 모두 무효화됩니다. |
| `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` | `pnpm db:seed` 로 만들 개발용 계정. 기본값은 `owner@trading-review.local` / `trading1234` 입니다. |
| `STORAGE_DRIVER` | `local`(파일시스템) 또는 `r2`(Cloudflare R2). 기본 `local` |
| `LOCAL_STORAGE_DIR` | `local` 드라이버의 저장 경로. 기본 `./storage/uploads` |
| `R2_ACCOUNT_ID` | Cloudflare 계정 ID(32자리 16진수). R2 > 버킷 > Settings > S3 API 엔드포인트에서 확인합니다. |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 대시보드 > Manage API tokens 에서 해당 버킷에 Object Read & Write 권한으로 발급합니다. |
| `R2_BUCKET` | 버킷 이름 |
| `R2_PUBLIC_HOST` | (선택) 버킷에 연결한 공개 커스텀 도메인. 스킴 없이 호스트만. 아래 "스토리지" 참고 |
| `NEXT_PUBLIC_APP_TIME_ZONE` | 캘린더 집계·입력 폼의 기준 타임존. 기본 `Asia/Seoul` |

## 스크립트

| 명령 | 설명 |
| --- | --- |
| `pnpm dev` | 개발 서버 (포트 3100) |
| `pnpm build` / `pnpm start` | 프로덕션 빌드 / 실행 |
| `pnpm lint` | ESLint |
| `pnpm db:up` / `pnpm db:down` | DB 컨테이너 기동 / 종료 |
| `pnpm db:generate` | `src/db/schema.ts` 변경분으로 마이그레이션 SQL 생성 |
| `pnpm db:migrate` | `drizzle/` 의 마이그레이션 적용 |
| `pnpm db:push` | 마이그레이션 파일 없이 스키마를 직접 반영 (개발 중 빠른 반복용) |
| `pnpm db:seed` | 기본 사용자·태그 시드 |
| `pnpm db:studio` | Drizzle Studio |

## 구현된 기능

- **포지션 기록** — 진입만 먼저 기록하거나 종료까지 한 번에 기록. 오픈 포지션은 상세 화면에서 나중에 종료.
  기록 항목은 티커·방향(Long/Short)·진입 가격·레버리지·진입 일시·진입 근거 태그·차트 이미지이며, 진입/종료 각각에 자유 서술 메모를 남길 수 있습니다.
- **손익 계산** — 수익률은 TRD 3.1 공식(롱/숏 각각)을 decimal.js 로 산출하고, 손익금은 사용자가 입력한 실현 금액을 그대로 씁니다.
  수량을 기록하지 않는 설계라 금액을 역산하지 않으며, 승/패/무는 손익금의 부호로 판정합니다. 입력 중 수익률 미리보기를 제공합니다.
- **차트 어노테이션** — 자유 펜·직선·화살표·사각형·원·텍스트, 선택/이동, 화면 끌기와 0.5~4배 확대, 색상 팔레트 7종, 선 두께 4단계,
  Undo/Redo(⌘Z / ⇧⌘Z), 확대·축소(⌘+ / ⌘- / ⌘0), 선택 후 Delete 로 삭제.
  완료 시 배경과 어노테이션을 합성해 **WebP(품질 0.85, 최대 너비 1920px) 단일 이미지만** 저장하고 원본·벡터 레이어는 보관하지 않습니다.
- **이미지 첨부** — 파일 선택, 드래그 앤 드롭, 클립보드 붙여넣기(⌘V) 지원. 업로드 상한 8MB, 허용 포맷 WebP/JPEG/PNG.
- **캘린더 대시보드** — 종료일 기준 승/패/무 나열(수익=파랑, 손실=빨강)과 일별 손익, 진입일 기준 `Open` 뱃지,
  월 누적 손익·종합 승률 요약, 월초부터의 누적 손익 곡선(일별 막대 + 누적 선).
- **거래 목록** — 상태·결과·종목·태그·기간 필터와 페이지네이션.
- **진입 근거 태그** — 다중 선택, 기록 화면에서 즉석 추가, 전용 관리 페이지.
- **티커 프리셋** — 자주 거래하는 종목을 미리 등록해 두면 첫 거래 전부터 자동완성 후보로 뜹니다.
  후보는 등록 목록과 실제 기록에 쓰인 티커의 합집합이라, 등록을 지워도 기존 기록은 그대로 남습니다.
- **표시 설정** — 손익을 금액 중심(`amount`)으로 볼지 수익률만(`rate`) 볼지 선택. 쿠키에 저장되어 서버 렌더링 시점부터 반영되며, 브라우저 단위로 적용됩니다.

## API

모든 엔드포인트는 `/api/v1` 하위에 있고 고정 사용자 컨텍스트에서 동작합니다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| `GET` / `POST` | `/positions` | 목록(필터·페이지네이션) / 신규 기록 |
| `GET` / `PATCH` / `DELETE` | `/positions/{id}` | 상세 / 수정 / 삭제 |
| `PATCH` | `/positions/{id}/close` | 오픈 포지션 종료 |
| `GET` | `/dashboard/calendar` | 월별 캘린더 집계 |
| `GET` / `POST` | `/tags` | 태그 목록 / 생성 |
| `DELETE` | `/tags/{id}` | 태그 삭제 |
| `GET` / `POST` | `/tickers` | 티커 자동완성 후보(등록 + 기록) / 등록 |
| `DELETE` | `/tickers/{id}` | 티커 등록 해제 (기록은 유지) |
| `POST` | `/images/upload` | 어노테이션 완료 이미지 업로드 |
| `GET` | `/images/{key}` | 저장된 이미지 서빙 |

요청 본문은 `src/lib/validation.ts` 의 zod 스키마로 검증하고, 응답과 에러 포맷은 `src/server/http.ts` 의 `route()` 래퍼가 일괄 처리합니다.

## 개발 도구 — Agentation

개발 모드에서만 화면 우하단에 [Agentation](https://agentation.com) 툴바가 뜹니다. 요소를 클릭해 메모를 남기면 셀렉터·DOM 경로·바운딩 박스가 담긴 마크다운을 복사할 수 있어, 코딩 에이전트에게 "어느 코드"인지 정확히 짚어줄 때 씁니다.

- 마운트 지점: `src/components/dev/agentation-toolbar.tsx` → `src/app/layout.tsx`
- `agentation` 은 **devDependency** 이며, `process.env.NODE_ENV` 분기로 프로덕션 번들에서 완전히 제거됩니다. 라이브러리 코드는 프로덕션 `.next` 산출물에 단 한 바이트도 포함되지 않습니다.
- 다만 `next build` 의 타입체크 단계에서는 패키지가 설치되어 있어야 합니다(`typescript`·`tailwindcss` 등 다른 devDependency 와 동일한 조건).
- 라이선스는 PolyForm Shield 1.0.0 — 경쟁 제품 개발 용도 사용만 금지된 비-OSI 라이선스입니다.

## 아키텍처 메모

```
drizzle/                마이그레이션 SQL + 스냅샷 (drizzle-kit generate 산출물)
src/
  db/
    schema.ts           테이블 · 열거형 · 관계 정의 (TRD 2)
    index.ts            커넥션 풀 + drizzle 인스턴스
    seed.ts             기본 사용자 · 태그 프리셋
  proxy.ts              미로그인 요청을 /login 으로 미리 걸러내는 낙관적 검사
  app/
    (auth)/             로그인 · 회원가입 화면과 Server Action
    api/v1/…            RESTful 라우트 핸들러 (TRD 5)
    page.tsx            캘린더 대시보드
    positions/…         목록 · 신규 · 상세 · 수정
    tags/               티커 · 태그 관리
    settings/           표시 설정 (Server Action)
  components/
    annotator/          Konva 기반 차트 어노테이션 에디터
    dev/                개발 모드 전용 도구 (Agentation 툴바)
    …                   폼 · 캘린더 · 자산 곡선 · 공용 UI
  lib/
    pnl.ts              수익률 · 승패 판정 · 승률 집계 (TRD 3)
    decimal.ts          Decimal 설정과 컬럼 스케일 상수
    settings.ts         표시 설정 타입 · 쿠키 키 (클라이언트 공용)
    storage/            StorageDriver 추상화 + 로컬 · R2 드라이버
    timezone.ts         캘린더 집계 타임존 경계 계산
    validation.ts       zod 요청 스키마
  server/               서비스 계층 (페이지·API 공용, `server-only`)
    current-user.ts     인증 관문 — 여기서만 userId 가 나온다
    auth.ts             가입 · 자격 증명 검증
    password.ts         scrypt 해싱
    session.ts          세션 쿠키 읽기 · 쓰기
    session-token.ts    HMAC 서명 · 검증 (proxy 와 공용)
```

- **인증** — 이메일·비밀번호 방식입니다. 비밀번호는 Node 내장 scrypt 로 해싱하고(`src/server/password.ts`), 로그인 상태는 HMAC 서명 쿠키 하나로 유지합니다(`src/server/session-token.ts`). 세션 테이블이 없어 조회 비용이 들지 않는 대신, 개별 세션을 서버에서 강제 만료시키려면 `SESSION_SECRET` 을 교체해 전체를 무효화해야 합니다.
- **멀티테넌시** — 모든 서비스 함수는 `userId` 를 첫 인자로 받고, 조회·수정·삭제 쿼리에 항상 `userId` 조건이 들어갑니다. 그 `userId` 를 내주는 유일한 관문이 `src/server/current-user.ts` 입니다. 페이지·서버 액션은 `getCurrentUserId()`(미로그인 시 `/login` 리다이렉트), 라우트 핸들러는 `getApiUserId()`(미로그인 시 401 JSON)를 씁니다. `src/proxy.ts` 는 쿠키 서명만 보는 낙관적 사전 차단일 뿐, 실제 방어선이 아닙니다.
- **스토리지** — `STORAGE_DRIVER` 로 `local`(파일시스템)과 `r2`(Cloudflare R2, S3 호환 API)를 고릅니다. 오브젝트 키는 `YYYY/MM/{내용 해시}.{ext}` 라 같은 이미지를 두 번 올려도 중복 저장되지 않고, 불변이므로 장기 캐시가 가능합니다. 드라이버를 추가하려면 `src/lib/storage/index.ts` 의 `getStorage()` 에 분기를 넣으면 됩니다.
- **R2 의 두 가지 서빙 모드** — `R2_PUBLIC_HOST` 를 비워 두면 버킷을 비공개로 두고 이미지 URL 은 `/api/v1/images/{key}` 가 되어, 로그인한 사용자에게만 서버가 대신 내려줍니다(기본값). 값을 채우면 URL 이 그 커스텀 도메인을 직접 가리켜 읽기가 Cloudflare 엣지에서 끝나는 대신, URL 을 아는 사람은 누구나 이미지를 볼 수 있습니다. 매매 스크린샷은 개인 기록이므로 공개 모드는 그 점을 감수할 때만 켜세요. 켠다면 어노테이션 편집이 캔버스를 오염(taint)시키지 않도록 버킷 CORS 에 앱 오리진을 허용해야 합니다 — 에디터는 저장된 이미지를 `crossOrigin="anonymous"` 로 다시 읽어 들입니다. 두 형태의 URL 이 DB 에 섞여 있어도 `keyFromUrl()` 이 양쪽 모두 인식합니다.
- **수치 정밀도** — `node-postgres` 는 `numeric` 을 문자열로 돌려주므로 부동소수점 변환이 개입하지 않습니다. 애플리케이션 연산은 decimal.js 로 하고, DTO 단계에서 컬럼 스케일에 맞춰 문자열을 고정합니다.
- **스키마 변경 절차** — `src/db/schema.ts` 를 수정한 뒤 `pnpm db:generate` 로 SQL 을 만들고 `pnpm db:migrate` 로 적용합니다. 생성된 SQL 은 커밋 대상입니다.
- **누적 수익률의 한계** — 계좌 규모를 기록하지 않으므로 자본 가중 수익률을 계산할 수 없습니다. 손익금을 감춘 `rate` 모드의 누적값은 거래별 수익률의 단순 합이며, 절대 성과가 아니라 추이 지표로만 읽어야 합니다.
- **수수료·펀딩비** — TRD 대로 v1 계산에서 제외되어 있습니다.
