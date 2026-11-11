import { describe, expect, it } from 'vitest';
import { HOME_BANNER_DEFINITIONS } from './homeBanners';

describe('홈 배너 정의(ROC-278)', () => {
  it('배너 5장마다 자기 id와 같은 이름의 데스크톱·모바일 이미지와 대체 배경색 클래스가 있다', () => {
    expect(HOME_BANNER_DEFINITIONS).toHaveLength(5);
    for (const banner of HOME_BANNER_DEFINITIONS) {
      expect(banner.image, banner.id).toBeDefined();
      expect(banner.image?.desktop, banner.id).toContain(`${banner.id}-desktop`);
      expect(banner.image?.mobile, banner.id).toContain(`${banner.id}-mobile`);
      // 1920 미만은 단색(bg-*), 1920 이상은 양옆을 이미지 좌우 끝 색으로 잇는 그라데이션(banner-wide-*)이다.
      expect(banner.backgroundClassName?.split(' '), banner.id).toEqual([
        `bg-${banner.id}`,
        `banner-wide-${banner.id}`,
      ]);
    }
  });

  it('배너마다 데스크톱·모바일 이미지 파일이 서로 다르다', () => {
    const desktopImages = HOME_BANNER_DEFINITIONS.map((banner) => banner.image?.desktop);
    const mobileImages = HOME_BANNER_DEFINITIONS.map((banner) => banner.image?.mobile);
    expect(new Set(desktopImages).size).toBe(5);
    expect(new Set(mobileImages).size).toBe(5);
  });
});
