/** 업로드 API(`/api/v1/images/upload`) 와 동일한 허용 포맷 */
const ACCEPTED = ["image/png", "image/jpeg", "image/webp"] as const;

function isAccepted(type: string): boolean {
  return (ACCEPTED as readonly string[]).includes(type);
}

function extensionOf(type: string): string {
  return type === "image/jpeg" ? "jpg" : type === "image/webp" ? "webp" : "png";
}

function toFile(blob: Blob): File {
  return new File([blob], `clipboard.${extensionOf(blob.type)}`, { type: blob.type });
}

/** 붙여넣기/드롭 이벤트의 DataTransfer 에서 첫 번째 이미지를 꺼낸다. */
export function imageFromDataTransfer(data: DataTransfer | null | undefined): File | null {
  if (!data) return null;
  for (const item of Array.from(data.items)) {
    if (item.kind !== "file" || !isAccepted(item.type)) continue;
    const file = item.getAsFile();
    if (file) return file;
  }
  return null;
}

/** DataTransfer 에 이미지가 아닌 텍스트가 들어있는지 — 텍스트 입력 중 붙여넣기를 가로채지 않기 위한 판별 */
export function hasTextPayload(data: DataTransfer | null | undefined): boolean {
  return Boolean(data && data.types.includes("text/plain"));
}

/** Async Clipboard API 읽기 지원 여부 (Firefox 는 미지원) */
export function canReadClipboard(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.clipboard?.read === "function";
}

export class ClipboardImageError extends Error {}

/**
 * 사용자 제스처(버튼 클릭) 안에서 클립보드를 직접 읽어 이미지를 가져온다.
 * 권한 거부·이미지 없음은 ClipboardImageError 로 구분해 던진다.
 */
export async function readClipboardImage(): Promise<File> {
  if (!canReadClipboard()) {
    throw new ClipboardImageError("이 브라우저는 클립보드 읽기를 지원하지 않습니다. ⌘V 로 붙여넣어 주세요.");
  }

  let items: ClipboardItem[];
  try {
    items = await navigator.clipboard.read();
  } catch {
    throw new ClipboardImageError("클립보드 접근이 거부되었습니다. 브라우저 권한을 허용하거나 ⌘V 로 붙여넣어 주세요.");
  }

  for (const item of items) {
    const type = item.types.find(isAccepted);
    if (!type) continue;
    return toFile(await item.getType(type));
  }

  throw new ClipboardImageError("클립보드에 PNG · JPEG · WebP 이미지가 없습니다.");
}
