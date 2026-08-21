import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
) => Promise<Buffer>;

const KEY_LENGTH = 64;
const SALT_LENGTH = 16;

/**
 * 비밀번호 해싱은 Node 내장 scrypt 를 쓴다.
 * bcrypt/argon2 처럼 별도 네이티브 의존성 없이 메모리 하드 KDF 를 얻을 수 있다.
 * 저장 형식: `scrypt$<salt hex>$<key hex>`
 *
 * seed 스크립트(순수 Node)에서도 써야 하므로 `server-only` 마커는 붙이지 않는다.
 * 대신 `node:crypto` 의존이 클라이언트 번들 유입을 빌드 단계에서 막아준다.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await scrypt(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

/** 해시 형식이 깨졌거나 불일치하면 false. 비교는 타이밍 공격을 피하려 상수 시간으로 한다. */
export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split("$");
  if (scheme !== "scrypt" || !saltHex || !keyHex) return false;

  const expected = Buffer.from(keyHex, "hex");
  if (expected.length !== KEY_LENGTH) return false;

  const actual = await scrypt(password, Buffer.from(saltHex, "hex"), KEY_LENGTH);
  return timingSafeEqual(actual, expected);
}
