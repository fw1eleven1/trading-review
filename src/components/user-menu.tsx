import { logout } from "@/app/(auth)/actions";
import { LogOutIcon } from "@/components/icons";
import { getSessionUser } from "@/server/current-user";

/**
 * 네비게이션 우측의 계정 표시.
 * 세션을 읽는 지점을 이 컴포넌트로 몰아두고 <Suspense> 로 감싸,
 * 루트 레이아웃이 쿠키 조회를 기다리느라 스트리밍이 늦어지지 않게 한다.
 */
export async function UserMenu() {
  const user = await getSessionUser();
  if (!user) return null;

  return (
    <div className="flex items-center gap-1.5">
      <span className="hidden max-w-[13rem] truncate text-xs text-muted lg:inline" title={user.email}>
        {user.email}
      </span>
      <form action={logout}>
        <button
          type="submit"
          title="로그아웃"
          aria-label="로그아웃"
          className="grid size-8 place-items-center rounded-lg text-muted transition-colors duration-200 hover:bg-surface-2 hover:text-foreground"
        >
          <LogOutIcon className="size-4" />
        </button>
      </form>
    </div>
  );
}
