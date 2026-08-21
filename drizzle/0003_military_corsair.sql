-- 기존 행이 있어도 통과하도록 3단계로 나눈다.
-- 임시로 채워넣는 '!' 는 scrypt 해시 형식이 아니므로 어떤 비밀번호로도 검증에 실패한다.
-- (기존 단일 사용자는 pnpm db:seed 로 비밀번호를 다시 설정한다)
ALTER TABLE "users" ADD COLUMN "password_hash" varchar(255);--> statement-breakpoint
UPDATE "users" SET "password_hash" = '!' WHERE "password_hash" IS NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "password_hash" SET NOT NULL;
