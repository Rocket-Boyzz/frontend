import { Link, useParams } from 'react-router';
import { SCREEN_PREVIEW_PATH } from './paths';
import { SCREEN_STATES } from './screenStates';

/** 화면 상태 목록. 각 항목을 누르면 그 상태를 화면 전체로 그린다(Figma 프레임과 같은 너비로 비교). */
function ScreenStateIndex() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-h1 text-fg">화면 상태 미리보기</h1>
      <p className="mt-2 text-body text-sub">
        개발 서버 전용. 운영 빌드에는 들어가지 않습니다. 인증 상태와 관계없이 화면만 그립니다.
      </p>
      <ul className="mt-6 flex flex-col gap-2">
        {SCREEN_STATES.map((state) => (
          <li key={state.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="w-16 text-caption text-cap">{state.screenId}</span>
            <Link
              to={`${SCREEN_PREVIEW_PATH}/${state.id}`}
              className="text-body-strong text-primary hover:text-primary-d"
            >
              {state.title}
            </Link>
            <span className="text-caption text-cap">
              {state.figmaNodes.length > 0
                ? `Figma ${state.figmaNodes.join(' · ')}`
                : 'Figma에 없음'}
            </span>
          </li>
        ))}
      </ul>
    </main>
  );
}

/** /__dev/screens 와 /__dev/screens/:stateId */
export function ScreenPreviewPage() {
  const { stateId } = useParams();
  if (!stateId) return <ScreenStateIndex />;

  const state = SCREEN_STATES.find((item) => item.id === stateId);
  if (!state) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-10">
        <h1 className="text-h1 text-fg">없는 상태입니다: {stateId}</h1>
        <Link to={SCREEN_PREVIEW_PATH} className="mt-4 inline-block text-primary">
          목록으로
        </Link>
      </main>
    );
  }
  // key: 상태를 바꿀 때 화면 안 상태(Toast 열림 등)를 새로 시작한다.
  return <div key={state.id}>{state.render()}</div>;
}
