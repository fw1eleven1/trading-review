import { z } from "zod";

/** DECIMAL(20, 8) 에 담을 수 있는 양수 문자열 (정수부 12자리, 소수부 8자리) */
const decimalString = (label: string, opts: { positive?: boolean } = {}) =>
  z
    .string()
    .trim()
    .min(1, `${label}을(를) 입력하세요.`)
    .regex(/^-?\d{1,12}(\.\d{1,8})?$/, `${label}은(는) 소수점 8자리 이내의 숫자여야 합니다.`)
    .refine((v) => !opts.positive || Number(v) > 0, `${label}은(는) 0보다 커야 합니다.`);

const isoDateTime = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label}을(를) 입력하세요.`)
    .refine((v) => !Number.isNaN(Date.parse(v)), `${label} 형식이 올바르지 않습니다.`);

export const sideSchema = z.enum(["LONG", "SHORT"]);

export const createPositionSchema = z
  .object({
    ticker: z.string().trim().min(1, "티커를 입력하세요.").max(50).toUpperCase(),
    side: sideSchema,
    leverage: z
      .string()
      .trim()
      .regex(/^\d{1,3}(\.\d{1,2})?$/, "레버리지는 소수점 2자리 이내의 숫자여야 합니다.")
      .refine((v) => Number(v) > 0, "레버리지는 0보다 커야 합니다.")
      .default("1"),
    entryPrice: decimalString("진입 가격", { positive: true }),
    entryAt: isoDateTime("진입 일시"),
    entryImageUrl: z.string().trim().max(1024).nullable().optional(),
    tagIds: z.array(z.uuid()).default([]),
    entryMemo: z.string().trim().max(5000).nullable().optional(),

    // 거래 완료 건을 한 번에 기록하는 경우 (PRD 2.1 기록 방식의 유연성)
    exitPrice: decimalString("종료 가격", { positive: true }).nullable().optional(),
    exitAt: isoDateTime("종료 일시").nullable().optional(),
    exitImageUrl: z.string().trim().max(1024).nullable().optional(),
    // 수량을 기록하지 않으므로 손익금은 계산하지 않고 직접 입력받는다 (음수 허용).
    pnlAmount: decimalString("실현 손익금").nullable().optional(),
    exitMemo: z.string().trim().max(5000).nullable().optional(),
  })
  .refine((v) => !v.exitPrice || !!v.exitAt, {
    message: "종료 가격을 입력했다면 종료 일시도 입력해야 합니다.",
    path: ["exitAt"],
  })
  .refine((v) => !v.exitAt || !!v.exitPrice, {
    message: "종료 일시를 입력했다면 종료 가격도 입력해야 합니다.",
    path: ["exitPrice"],
  })
  .refine((v) => !v.exitAt || Date.parse(v.exitAt) >= Date.parse(v.entryAt), {
    message: "종료 일시는 진입 일시보다 빠를 수 없습니다.",
    path: ["exitAt"],
  })
  .refine((v) => !v.exitPrice || v.pnlAmount != null, {
    message: "종료 정보를 기록하려면 실현 손익금도 입력해야 합니다.",
    path: ["pnlAmount"],
  });

export const closePositionSchema = z.object({
  exitPrice: decimalString("종료 가격", { positive: true }),
  exitAt: isoDateTime("종료 일시"),
  pnlAmount: decimalString("실현 손익금"),
  exitImageUrl: z.string().trim().max(1024).nullable().optional(),
  exitMemo: z.string().trim().max(5000).nullable().optional(),
});

export const updatePositionSchema = z.object({
  ticker: z.string().trim().min(1).max(50).toUpperCase().optional(),
  side: sideSchema.optional(),
  leverage: z
    .string()
    .trim()
    .regex(/^\d{1,3}(\.\d{1,2})?$/)
    .optional(),
  entryPrice: decimalString("진입 가격", { positive: true }).optional(),
  entryAt: isoDateTime("진입 일시").optional(),
  entryImageUrl: z.string().trim().max(1024).nullable().optional(),
  exitPrice: decimalString("종료 가격", { positive: true }).nullable().optional(),
  exitAt: isoDateTime("종료 일시").nullable().optional(),
  exitImageUrl: z.string().trim().max(1024).nullable().optional(),
  pnlAmount: decimalString("실현 손익금").nullable().optional(),
  tagIds: z.array(z.uuid()).optional(),
  entryMemo: z.string().trim().max(5000).nullable().optional(),
  exitMemo: z.string().trim().max(5000).nullable().optional(),
});

export const shareOptionsSchema = z.object({
  /** 공유 화면에서 손익금을 감추고 수익률만 보여줄지 */
  hideAmount: z.boolean().default(false),
});

export const createTickerSchema = z.object({
  // 기록의 ticker 필드와 같은 규칙이어야 자동완성 후보와 실제 값이 어긋나지 않는다.
  symbol: z.string().trim().min(1, "티커를 입력하세요.").max(50).toUpperCase(),
});

export const listPositionsSchema = z.object({
  status: z.enum(["OPEN", "CLOSED"]).optional(),
  ticker: z.string().trim().max(50).optional(),
  tagId: z.uuid().optional(),
  result: z.enum(["WIN", "LOSS", "DRAW"]).optional(),
  from: isoDateTime("시작일").optional(),
  to: isoDateTime("종료일").optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const calendarQuerySchema = z.object({
  year: z.coerce.number().int().min(1970).max(2999),
  month: z.coerce.number().int().min(1).max(12),
});

export const createTagSchema = z.object({
  name: z.string().trim().min(1, "태그 이름을 입력하세요.").max(50),
});

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "이메일을 입력하세요.")
  .max(255, "이메일이 너무 깁니다.")
  .pipe(z.email("이메일 형식이 올바르지 않습니다."));

export const signupSchema = z
  .object({
    email: emailField,
    // 상한은 scrypt 연산 비용을 공격에 쓰지 못하도록 두는 방어선이다.
    password: z
      .string()
      .min(8, "비밀번호는 8자 이상이어야 합니다.")
      .max(72, "비밀번호는 72자 이하여야 합니다."),
    passwordConfirm: z.string(),
  })
  .refine((v) => v.password === v.passwordConfirm, {
    message: "비밀번호가 일치하지 않습니다.",
    path: ["passwordConfirm"],
  });

export const loginSchema = z.object({
  email: emailField,
  // 로그인은 기존 계정을 확인만 하므로 형식 규칙을 다시 강제하지 않는다.
  password: z.string().min(1, "비밀번호를 입력하세요.").max(72),
});

export type CreatePositionInput = z.infer<typeof createPositionSchema>;
export type ClosePositionInput = z.infer<typeof closePositionSchema>;
export type UpdatePositionInput = z.infer<typeof updatePositionSchema>;
export type ShareOptionsInput = z.infer<typeof shareOptionsSchema>;
export type CreateTickerInput = z.infer<typeof createTickerSchema>;
export type ListPositionsInput = z.infer<typeof listPositionsSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
