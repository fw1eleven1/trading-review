"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

import { cn } from "@/lib/cn";

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** 이미 기록에 사용한 티커 목록 (자동완성 후보) */
  tickers: string[];
  placeholder?: string;
  maxLength?: number;
}

const MAX_SUGGESTIONS = 8;

/** 입력값과의 관련도 순으로 후보를 추린다: 접두사 일치 > 부분 일치. */
function filterTickers(tickers: string[], query: string): string[] {
  const keyword = query.trim().toLowerCase();
  if (!keyword) return tickers.slice(0, MAX_SUGGESTIONS);

  const prefix: string[] = [];
  const partial: string[] = [];
  for (const ticker of tickers) {
    const target = ticker.toLowerCase();
    if (target.startsWith(keyword)) prefix.push(ticker);
    else if (target.includes(keyword)) partial.push(ticker);
  }
  return [...prefix, ...partial].slice(0, MAX_SUGGESTIONS);
}

/**
 * 티커 입력 + 자동완성.
 * 새 티커는 입력한 그대로 저장되고, 이전에 쓴 티커는 아래 목록에서 골라 넣을 수 있다.
 */
export function TickerCombobox({ value, onChange, tickers, placeholder, maxLength }: Props) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const matches = useMemo(() => filterTickers(tickers, value), [tickers, value]);
  // 입력값과 정확히 같은 후보 하나만 남았다면 더 고를 게 없다.
  const exactOnly = matches.length === 1 && matches[0].toLowerCase() === value.trim().toLowerCase();
  const visible = open && matches.length > 0 && !exactOnly;

  useEffect(() => {
    if (!visible) return;
    // 바깥 클릭으로 닫기 (input blur 만으로는 스크롤바 드래그 등에서 오작동)
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [visible]);

  useEffect(() => {
    if (highlight < 0) return;
    listRef.current?.children[highlight]?.scrollIntoView({ block: "nearest" });
  }, [highlight]);

  const select = (ticker: string) => {
    onChange(ticker);
    setOpen(false);
    setHighlight(-1);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlight(0);
        return;
      }
      if (matches.length === 0) return;
      const delta = event.key === "ArrowDown" ? 1 : -1;
      setHighlight((prev) => (prev + delta + matches.length) % matches.length);
      return;
    }

    if (event.key === "Enter" && visible && highlight >= 0) {
      // 후보를 고르는 Enter 가 폼 제출로 이어지지 않도록 막는다.
      event.preventDefault();
      select(matches[highlight]);
      return;
    }

    if (event.key === "Escape" && visible) {
      event.preventDefault();
      setOpen(false);
      setHighlight(-1);
    }
  };

  return (
    <div ref={wrapperRef} className="relative">
      <input
        className="field"
        role="combobox"
        aria-expanded={visible}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={visible && highlight >= 0 ? `${listId}-${highlight}` : undefined}
        autoComplete="off"
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setHighlight(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />

      {visible ? (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          className="card absolute z-20 mt-1 max-h-56 w-full overflow-y-auto py-1 shadow-lg shadow-black/40"
        >
          {matches.map((ticker, index) => (
            <li
              key={ticker}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === highlight}
              className={cn(
                "num cursor-pointer px-3 py-2 text-sm",
                index === highlight ? "bg-accent/15 text-accent" : "text-foreground hover:bg-surface-2",
              )}
              // click 전에 input 이 blur 되며 목록이 닫히는 것을 막는다.
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setHighlight(index)}
              onClick={() => select(ticker)}
            >
              {ticker}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
