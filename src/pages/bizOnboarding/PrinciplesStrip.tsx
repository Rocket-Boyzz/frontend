import { cx } from '../../components/ui/classNames';
import { PRINCIPLES } from './onboardingContent';

/**
 * 원칙 띠(Figma principles 906:16253, 모바일 906:16925). 데스크톱은 위아래 선이 있는 가로 3칸(칸 사이 세로선),
 * 모바일은 아래 선이 있는 세로 3줄이다.
 */
export function PrinciplesStrip() {
  return (
    <section aria-label="서비스 원칙" className="border-line bg-surface xl:border-y">
      <ul className="mx-auto box-content flex max-w-288 flex-col px-5 py-2 xl:flex-row xl:px-4 xl:py-7">
        {PRINCIPLES.map((principle, index) => (
          <li
            key={principle.title}
            className={cx(
              'flex flex-1 flex-col gap-0.5 border-b border-line py-3.5 xl:gap-1 xl:border-b-0 xl:py-0',
              index === 0 ? 'xl:pr-6' : 'xl:border-l xl:px-6',
            )}
          >
            <p className="text-body-strong text-fg">{principle.title}</p>
            <p className="text-body-sm text-sub">{principle.description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
