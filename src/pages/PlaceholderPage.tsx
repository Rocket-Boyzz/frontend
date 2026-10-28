import type { ReactNode } from 'react';
import type { ScreenRoute } from '../routes/paths';

interface PlaceholderPageProps {
  screen: ScreenRoute;
  children?: ReactNode;
}

/** 실제 화면을 만들기 전, 라우트가 어느 화면인지 확인하는 자리 화면. */
export function PlaceholderPage({ screen, children }: PlaceholderPageProps) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <p className="text-sm font-semibold text-emerald-700">{screen.screenId}</p>
      <h1 className="mt-2 text-2xl font-bold">{screen.screenName}</h1>
      <p className="mt-3 text-stone-600">화면 준비 중이에요.</p>
      {children && <div className="mt-6">{children}</div>}
    </main>
  );
}
