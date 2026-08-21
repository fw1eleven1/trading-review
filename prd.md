# 매매 일지 웹 프로그램 기술 요구사항 정의서 (TRD v1.0)

---

## 1. 시스템 아키텍처 및 기술 스택

| 구분            | 추천 기술 스택                                 | 선정 사유                                                                        |
| --------------- | ---------------------------------------------- | -------------------------------------------------------------------------------- |
| **Frontend**    | Next.js (App Router), TypeScript, Tailwind CSS | 반응형 UI 구성, 서버 사이드 렌더링 및 캘린더 뷰 최적화                           |
| **Canvas Tool** | Fabric.js 또는 Konva.js                        | 차트 이미지 위 자유 펜, 화살표, 텍스트, 도형 어노테이션 및 렌더링 제어 용이      |
| **Backend**     | Next.js Route Handlers (Node.js)               | RESTful API 엔드포인트 제공 및 비즈니스 로직 처리                                |
| **Database**    | PostgreSQL                                     | 암호화폐 소수점 계산을 위한 정밀 `DECIMAL` 타입 지원 및 멀티테넌시 인덱싱 최적화 |
| **Storage**     | Cloudflare R2                                  | 최종 차트 스크린샷 이미지 저장 및 용량 최적화                                    |

---

## 2. 데이터베이스 스키마 설계

향후 Multi-user 확장을 고려하여 모든 리소스 테이블에 `user_id`를 외래 키로 배치하고 복합 인덱스를 적용합니다.

```text
[users] 1 ──< [positions] >──< [position_tags] >──1 [tags]
```

### 2.1. `users` (사용자)

| 컬럼명       | 데이터 타입       | 제약 조건               | 설명               |
| ------------ | ----------------- | ----------------------- | ------------------ |
| `id`         | UUID / BIGINT     | PK, Auto Increment      | 고유 사용자 식별자 |
| `email`      | VARCHAR(255)      | NOT NULL, UNIQUE        | 사용자 이메일 계정 |
| `created_at` | TIMESTAMP WITH TZ | NOT NULL, DEFAULT NOW() | 생성 일시          |

### 2.2. `positions` (포지션 및 거래 내역)

| 컬럼명            | 데이터 타입                 | 제약 조건                       | 설명                                  |
| ----------------- | --------------------------- | ------------------------------- | ------------------------------------- |
| `id`              | UUID / BIGINT               | PK, Auto Increment              | 포지션 고유 식별자                    |
| `user_id`         | UUID / BIGINT               | FK(`users.id`), NOT NULL, INDEX | 소유자 식별자                         |
| `ticker`          | VARCHAR(50)                 | NOT NULL, INDEX                 | 종목 코드/심볼 (예: BTC/USDT, AAPL)   |
| `side`            | ENUM('LONG', 'SHORT')       | NOT NULL                        | 포지션 방향                           |
| `leverage`        | DECIMAL(5, 2)               | NOT NULL, DEFAULT 1.00          | 레버리지 배수 (기본값 1)              |
| `status`          | ENUM('OPEN', 'CLOSED')      | NOT NULL, DEFAULT 'OPEN'        | 포지션 상태                           |
| `entry_price`     | DECIMAL(20, 8)              | NOT NULL                        | 진입 평균 단가                        |
| `entry_quantity`  | DECIMAL(20, 8)              | NOT NULL                        | 총 진입 수량                          |
| `entry_amount`    | DECIMAL(20, 8)              | NOT NULL                        | 총 진입 금액 (Entry Price × Quantity) |
| `entry_at`        | TIMESTAMP WITH TZ           | NOT NULL                        | 진입 일시                             |
| `entry_image_url` | VARCHAR(1024)               | NULLABLE                        | 진입 차트 어노테이션 완료 이미지 URL  |
| `exit_price`      | DECIMAL(20, 8)              | NULLABLE                        | 청산 평균 단가                        |
| `exit_at`         | TIMESTAMP WITH TZ           | NULLABLE                        | 청산 일시                             |
| `exit_image_url`  | VARCHAR(1024)               | NULLABLE                        | 청산 차트 어노테이션 완료 이미지 URL  |
| `pnl_amount`      | DECIMAL(20, 8)              | NULLABLE                        | 최종 실현 손익금                      |
| `pnl_rate`        | DECIMAL(10, 4)              | NULLABLE                        | 최종 수익률 (%)                       |
| `result`          | ENUM('WIN', 'LOSS', 'DRAW') | NULLABLE                        | 거래 결과 판정                        |
| `created_at`      | TIMESTAMP WITH TZ           | NOT NULL, DEFAULT NOW()         | 레코드 생성 일시                      |
| `updated_at`      | TIMESTAMP WITH TZ           | NOT NULL, DEFAULT NOW()         | 레코드 수정 일시                      |

**인덱스 설계**

```sql
CREATE INDEX idx_positions_user_exit ON positions (user_id, exit_at, status);
```

### 2.3. `tags` (진입 근거 태그) & `position_tags` (매핑 테이블)

| 테이블          | 컬럼 구성                                                                      |
| --------------- | ------------------------------------------------------------------------------ |
| `tags`          | `id` (PK), `user_id` (FK, INDEX), `name` (VARCHAR(50), NOT NULL), `created_at` |
| `position_tags` | `position_id` (FK), `tag_id` (FK), PK: (`position_id`, `tag_id`)               |

---

## 3. 핵심 비즈니스 및 계산 로직

가상자산 소수점 정밀도 유지를 위해 애플리케이션 레벨에서는 부동소수점(Float) 대신 **Decimal 객체**(e.g., `decimal.js`, `bignumber.js`)를 사용하여 연산합니다.

### 3.1. 수익금 및 수익률 산출 공식

> 수수료 / 펀딩비를 제외한 단순 계산 기준입니다.

**Long 포지션**

$$PnL_{amount} = (\text{Exit Price} - \text{Entry Price}) \times \text{Quantity} \times \text{Leverage}$$

$$PnL_{rate}(\%) = \left( \frac{\text{Exit Price} - \text{Entry Price}}{\text{Entry Price}} \right) \times \text{Leverage} \times 100$$

**Short 포지션**

$$PnL_{amount} = (\text{Entry Price} - \text{Exit Price}) \times \text{Quantity} \times \text{Leverage}$$

$$PnL_{rate}(\%) = \left( \frac{\text{Entry Price} - \text{Exit Price}}{\text{Entry Price}} \right) \times \text{Leverage} \times 100$$

### 3.2. 결과 판정 및 통계 집계 로직

**승/패 판정 (`result`)**

| 조건             | 판정 결과   |
| ---------------- | ----------- |
| `pnl_amount` > 0 | `WIN` (승)  |
| `pnl_amount` < 0 | `LOSS` (패) |
| `pnl_amount` = 0 | `DRAW` (무) |

**집계 지표**

| 지표           | 산출 방식                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------ |
| 월별 누적 손익 | 해당 월에 청산된 모든 포지션의 `pnl_amount` 총합 ($\sum PnL_{amount}$)                                 |
| 월별 종합 승률 | $\text{Win Rate}(\%) = \left( \frac{\text{Total Wins}}{\text{Total Closed Trades}} \right) \times 100$ |

> `Total Closed Trades = Total Wins + Total Losses + Total Draws`

---

## 4. 차트 어노테이션 및 이미지 처리 파이프라인

스토리지 효율성을 극대화하기 위해 **원본 이미지와 벡터 레이어를 영구 저장하지 않고**, 최종 렌더링된 단일 래스터 이미지만 업로드합니다.

```text
[클라이언트: 이미지 로드]
       ↓
[HTML5 Canvas: 배경 이미지 + 어노테이션 벡터 레이어 합성]
       ↓ (완료 버튼 클릭 시)
[Canvas Export: canvas.toBlob('image/webp', quality=0.85)]
       ↓
[스토리지 업로드 (Pre-signed URL / Multipart Upload)]
       ↓
[positions 테이블의 image_url 컬럼에 최종 경로 저장]
```

### 4.1. 에디터 도구 구성

| 분류      | 항목                                                                                        |
| --------- | ------------------------------------------------------------------------------------------- |
| 드로잉    | 자유 곡선(Pen Path), 직선/화살표(Arrow Math Vector), 사각형(Rect), 원(Circle), 텍스트(Text) |
| 편집 제어 | 색상 팔레트(Color Picker), 선 두께 조절, Undo(스택 기반 되돌리기)                           |

### 4.2. 압축 및 포맷 정책

| 항목        | 정책                                                 |
| ----------- | ---------------------------------------------------- |
| 포맷        | WebP (미지원 환경 fallback: JPEG)                    |
| 해상도 제한 | 원본 비율 유지, 최대 너비(Max-width) 1920px 리사이징 |

---

## 5. RESTful API 명세 요약

모든 엔드포인트는 인증 토큰(Session/Bearer)을 통해 식별된 `user_id` 기준의 데이터만 격리 조회/수정합니다.

| Method  | Endpoint                       | 설명                                           | 주요 Request Body / Param                                                                                   |
| ------- | ------------------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `POST`  | `/api/v1/positions`            | 진입 기록 생성 (단독 진입 또는 종료 동시 기록) | `ticker`, `side`, `leverage`, `entry_price`, `entry_quantity`, `tags[]`, `entry_image_url`, `exit_*` (선택) |
| `PATCH` | `/api/v1/positions/{id}/close` | 오픈된 포지션 청산 기록                        | `exit_price`, `exit_at`, `exit_image_url`                                                                   |
| `GET`   | `/api/v1/positions`            | 포지션 목록 필터 조회                          | `status`, `ticker`, `tag_id`, `page`, `limit`                                                               |
| `GET`   | `/api/v1/dashboard/calendar`   | 월별 캘린더 및 통계 조회                       | `year=2026`, `month=8`                                                                                      |
| `POST`  | `/api/v1/tags`                 | 진입 근거 태그 등록                            | `name`                                                                                                      |
| `POST`  | `/api/v1/images/upload`        | 어노테이션 완료 이미지 업로드                  | `multipart/form-data` (Single File)                                                                         |

### 5.1. 캘린더 뷰 응답 데이터 구조 예시

`GET /api/v1/dashboard/calendar`

```json
{
	"summary": {
		"year": 2026,
		"month": 8,
		"total_pnl_amount": 1420.5,
		"total_trades": 12,
		"win_count": 8,
		"loss_count": 4,
		"win_rate": 66.67
	},
	"calendar_days": [
		{
			"date": "2026-08-20",
			"results": ["WIN", "LOSS", "WIN"],
			"open_positions_count": 1
		}
	]
}
```

---

## 6. 비기능 및 확장성 요구사항

| 요구사항                                  | 상세 내용                                                                                                                                               |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **멀티테넌시(Multi-tenancy) 데이터 격리** | ORM/DB 레이어에서 모든 `SELECT`, `UPDATE`, `DELETE` 쿼리에 `WHERE user_id = :current_user_id`를 강제 적용합니다.                                        |
| **부동소수점 오차 방지**                  | 주식뿐 아니라 소수점 자릿수가 긴 암호화폐(BTC, ETH 등)를 완벽히 수용하기 위해 가격/수량 컬럼은 최소 `DECIMAL(20, 8)` 수준의 정밀도를 유지합니다.        |
| **캘린더 렌더링 성능 최적화**             | 캘린더 진입 시 개별 거래 전체 데이터를 불러오지 않고, `exit_at` 기준의 승/패 요약 리스트와 일자별 Open 포지션 수량만 경량화하여 집계 쿼리로 전송합니다. |
