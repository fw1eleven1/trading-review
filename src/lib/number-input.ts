/**
 * 숫자 입력칸에 들어온 값에서 허용 문자만 남긴다.
 * 제어 컴포넌트의 onChange 에서 걸러 두면 붙여넣기·IME 입력도 함께 막힌다.
 *
 * 소수점은 하나만 허용하고, 부호는 signed 일 때만 맨 앞에서 허용한다.
 */
export function sanitizeDecimalInput(value: string, opts: { signed?: boolean } = {}): string {
  const negative = opts.signed && value.trimStart().startsWith("-");
  const [head, ...rest] = value.replace(/[^\d.]/g, "").split(".");
  const digits = rest.length > 0 ? `${head}.${rest.join("")}` : head;
  return negative ? `-${digits}` : digits;
}
