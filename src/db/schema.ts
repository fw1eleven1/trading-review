import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

/**
 * 매매 일지 스키마 (TRD 2. 데이터베이스 스키마 설계)
 *
 * 멀티테넌시: 모든 리소스 테이블은 user_id 를 FK 로 보유하며,
 * 조회 경로에 맞춘 복합 인덱스를 적용한다.
 */

export const positionSide = pgEnum("PositionSide", ["LONG", "SHORT"]);
export const positionStatus = pgEnum("PositionStatus", ["OPEN", "CLOSED"]);
export const tradeResult = pgEnum("TradeResult", ["WIN", "LOSS", "DRAW"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  // scrypt 해시 (`scrypt$salt$key`). 평문은 어떤 경로로도 저장하지 않는다.
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
});

export const positions = pgTable(
  "positions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    ticker: varchar("ticker", { length: 50 }).notNull(),
    side: positionSide("side").notNull(),
    leverage: numeric("leverage", { precision: 5, scale: 2 }).notNull().default("1.00"),
    status: positionStatus("status").notNull().default("OPEN"),

    // 진입 (Entry)
    entryPrice: numeric("entry_price", { precision: 20, scale: 8 }).notNull(),
    entryAt: timestamp("entry_at", { withTimezone: true, precision: 6 }).notNull(),
    entryImageUrl: varchar("entry_image_url", { length: 1024 }),

    // 종료 (Exit)
    exitPrice: numeric("exit_price", { precision: 20, scale: 8 }),
    exitAt: timestamp("exit_at", { withTimezone: true, precision: 6 }),
    exitImageUrl: varchar("exit_image_url", { length: 1024 }),

    // 손익 (금액은 사용자가 입력, 수익률·판정은 종료 시 서버에서 산출)
    pnlAmount: numeric("pnl_amount", { precision: 20, scale: 8 }),
    pnlRate: numeric("pnl_rate", { precision: 10, scale: 4 }),
    result: tradeResult("result"),

    // 근거 메모. 컬럼명 memo 는 진입 근거만 있던 초기 스키마의 잔재라 그대로 두고 필드명으로만 구분한다.
    entryMemo: text("memo"),
    exitMemo: text("exit_memo"),

    // 공개 공유 링크. 토큰이 있는 동안만 /share/{token} 이 로그인 없이 열린다.
    shareToken: varchar("share_token", { length: 64 }),
    // 공유 화면에서 손익금을 감출지 (링크를 만들 때 선택). 수익률은 항상 보여준다.
    shareHideAmount: boolean("share_hide_amount").notNull().default(false),
    sharedAt: timestamp("shared_at", { withTimezone: true, precision: 6 }),

    createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, precision: 6 })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    // 캘린더/목록 조회 최적화 (TRD 2.2 인덱스 설계)
    index("idx_positions_user_exit").on(table.userId, table.exitAt, table.status),
    index("idx_positions_user_entry").on(table.userId, table.entryAt),
    index("idx_positions_user_ticker").on(table.userId, table.ticker),
    // 토큰 단건 조회 경로. NULL 은 유니크 제약에 걸리지 않으므로 미공유 행은 얼마든지 공존한다.
    uniqueIndex("uq_positions_share_token").on(table.shareToken),
  ],
);

export const tags = pgTable(
  "tags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 50 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_tags_user_name").on(table.userId, table.name),
    index("idx_tags_user").on(table.userId),
  ],
);

/**
 * 미리 등록해 두는 티커.
 * 자동완성 후보는 이 목록과 실제 기록에 쓰인 티커의 합집합이라, 여기서 지워도 기록은 그대로 남는다.
 */
export const tickers = pgTable(
  "tickers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    symbol: varchar("symbol", { length: 50 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, precision: 6 }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("uq_tickers_user_symbol").on(table.userId, table.symbol),
    index("idx_tickers_user").on(table.userId),
  ],
);

export const positionTags = pgTable(
  "position_tags",
  {
    positionId: uuid("position_id")
      .notNull()
      .references(() => positions.id, { onDelete: "cascade" }),
    tagId: uuid("tag_id")
      .notNull()
      .references(() => tags.id, { onDelete: "cascade" }),
  },
  (table) => [
    primaryKey({ columns: [table.positionId, table.tagId] }),
    index("idx_position_tags_tag").on(table.tagId),
  ],
);

export const usersRelations = relations(users, ({ many }) => ({
  positions: many(positions),
  tags: many(tags),
  tickers: many(tickers),
}));

export const tickersRelations = relations(tickers, ({ one }) => ({
  user: one(users, { fields: [tickers.userId], references: [users.id] }),
}));

export const positionsRelations = relations(positions, ({ one, many }) => ({
  user: one(users, { fields: [positions.userId], references: [users.id] }),
  tags: many(positionTags),
}));

export const tagsRelations = relations(tags, ({ one, many }) => ({
  user: one(users, { fields: [tags.userId], references: [users.id] }),
  positions: many(positionTags),
}));

export const positionTagsRelations = relations(positionTags, ({ one }) => ({
  position: one(positions, { fields: [positionTags.positionId], references: [positions.id] }),
  tag: one(tags, { fields: [positionTags.tagId], references: [tags.id] }),
}));

export type PositionSide = (typeof positionSide.enumValues)[number];
export type PositionStatus = (typeof positionStatus.enumValues)[number];
export type TradeResult = (typeof tradeResult.enumValues)[number];

export type PositionRow = typeof positions.$inferSelect;
export type TagRow = typeof tags.$inferSelect;
export type TickerRow = typeof tickers.$inferSelect;
export type UserRow = typeof users.$inferSelect;
