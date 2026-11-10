import { useLoginNotice } from '../auth/useLoginNotice';
import { LandingPage } from './LandingPage';

/**
 * SCR-001 랜딩 연결(ROC-30). 소비자·기업이 로그아웃하고 들어오면 "로그아웃했어요" Toast를 한 번 띄운다.
 * 라우터 상태(loggedOut)는 처음 그릴 때 읽고 history에서 지워, 새로고침·뒤로 가기로 다시 보이지 않게 한다.
 */
export function LandingContainer() {
  const { isLoggedOut } = useLoginNotice();
  return <LandingPage showLoggedOutToast={isLoggedOut} />;
}
