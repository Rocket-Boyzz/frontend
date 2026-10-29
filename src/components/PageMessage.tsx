import type { ReactNode } from 'react';

interface PageMessageProps {
  /** 화면 제목(Heading/H1). 페이지의 h1이 된다. */
  title: string;
  /** 제목 아래 설명(Body/Large). */
  description?: string;
  /** 설명 아래 작은 보조 정보(Caption). 예: "주소: /biz/admin" */
  detail?: ReactNode;
  /** 맨 아래 행동 요소. 페이지 이동은 링크에 buttonClassName을 붙여 넣는다. */
  action?: ReactNode;
  /** 화면 ID(SCR-xxx). 있으면 data-screen-id로 남긴다. */
  screenId?: string;
}

/**
 * 헤더 아래 본문 전체를 차지하는 안내 화면(접근 권한 없음, 없는 주소 등).
 * Figma SCR-034 본문(108:1499·108:1500): 1440 기준 좌우 144px(내용 너비 1152), 위 32·아래 72,
 * 흰 카드(border/subtle 테두리, radius/md, 안쪽 40·56, 간격 12)에 가운데 정렬.
 * 모바일 프레임이 없어 좁은 화면에서는 바깥 16·카드 안쪽 20·40으로 줄인다.
 */
export function PageMessage({ title, description, detail, action, screenId }: PageMessageProps) {
  return (
    <main
      data-screen-id={screenId}
      // box-content: 내용 너비를 최대 1152px로 두고 좌우 16px 여백을 그 바깥에 더한다(1440에서 좌우 144px).
      className="mx-auto box-content max-w-288 px-4 pt-8 pb-18"
    >
      <section className="flex flex-col items-center gap-3 rounded-md border border-line3 bg-surface px-5 py-10 text-center break-keep md:px-10 md:py-14">
        <h1 className="text-h1 text-fg">{title}</h1>
        {description && <p className="text-body-lg text-fg2">{description}</p>}
        {detail && <p className="text-caption break-all text-cap">{detail}</p>}
        {action}
      </section>
    </main>
  );
}
