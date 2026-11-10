export type Role = 'consumer' | 'company' | 'operator';

/**
 * 로그인 상태가 끝난 이유(ROC-30). 가드가 비로그인 사용자를 어디로 보낼지 정할 때 쓴다.
 * - logout: 로그아웃 버튼. 역할별 로그아웃 후 화면으로 보낸다.
 * - expired: 토큰 갱신이 거절됨. 그 역할의 로그인 화면으로 보내고, message가 있으면 보여 준다.
 */
export interface SignOutInfo {
  role: Role;
  reason: 'logout' | 'expired';
  /** 서버가 준 사용자용 문구(정지·탈퇴 계정). */
  message?: string;
}

/**
 * 화면과 접근 가드가 보는 인증 상태.
 * 토큰 저장·갱신 방식은 아직 정하지 않았으므로(ADR-008) 여기에는 토큰을 두지 않는다.
 */
export type AuthState =
  | { status: 'loading' }
  | {
      status: 'anonymous';
      /** 방금 로그인 상태가 끝났으면 그 이유. 비회원 화면에 들어가면 지운다(ROC-30). */
      signOut?: SignOutInfo;
    }
  | {
      status: 'authenticated';
      role: 'consumer';
      profileComplete: boolean;
      /**
       * 소셜 인증만 마치고 계정이 아직 없는 신규 소비자(accessToken 없이 signupToken만 있음, ROC-27).
       * 추가 정보 입력(/join)에는 들어가지만, 비회원 전용 화면에서는 비로그인처럼 다룬다.
       */
      isSignupPending?: boolean;
    }
  | { status: 'authenticated'; role: 'company' | 'operator' };

/**
 * 인증 상태를 공급하는 외부 저장소. `useSyncExternalStore`로 읽는다.
 * `getSnapshot`은 상태가 바뀌지 않았으면 같은 객체를 돌려줘야 한다.
 */
export interface AuthSource {
  getSnapshot(): AuthState;
  subscribe(listener: () => void): () => void;
}

export type AuthenticatedState = Extract<AuthState, { status: 'authenticated' }>;
