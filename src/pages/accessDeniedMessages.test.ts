import { describe, expect, it } from 'vitest';
import type { Role } from '../auth/types';
import type { ScreenGroup } from '../routes/screenGroups';
import { GENERIC_DENIED_MESSAGE, getDeniedMessage } from './accessDeniedMessages';

describe('접근 불가 공통 문구', () => {
  // 가드가 허용하는 조합이라 화면에서는 나오지 않지만, 문구 표에 없는 조합은 공통 문구로 처리한다.
  it.each<[ScreenGroup, Role]>([
    ['business', 'company'],
    ['consumerHome', 'consumer'],
    ['consumerShop', 'consumer'],
    ['consumerMyPage', 'consumer'],
    ['consumerJoin', 'consumer'],
    ['operator', 'operator'],
  ])('%s 묶음을 %s 가 보면 공통 문구를 쓴다', (group, viewerRole) => {
    expect(getDeniedMessage(group, viewerRole)).toEqual(GENERIC_DENIED_MESSAGE);
    expect(GENERIC_DENIED_MESSAGE.title).toBe('이 페이지에 접근할 권한이 없습니다.');
  });
});
