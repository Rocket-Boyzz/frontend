import { cx } from '../../../components/ui/classNames';

/** 글자 사이 시작 간격과 첫 글자 지연(프로토타입 .mg .ch: i × 60ms + 0.2s). */
const LETTER_STAGGER_MS = 60;
const FIRST_LETTER_DELAY_MS = 200;

interface SceneTitleProps {
  text: string;
  /** 글자가 들어오는 방식. rise: 아래에서 올라옴(주문 완료), slant: 기울어져 들어옴(배송 출발). */
  entrance: 'rise' | 'slant';
  className?: string;
}

/**
 * 모션 그래픽 장면의 큰 제목(ROC-293). 글자마다 조금씩 늦게 들어온다. 크기·위치는 scene-title(src/index.css)이 장면 폭에 맞춘다.
 * 장면 전체가 aria-hidden이라 화면 읽기 프로그램은 장면 아래 문구를 읽는다.
 */
export function SceneTitle({ text, entrance, className }: SceneTitleProps) {
  return (
    <p data-scene-title="" className={cx('scene-title', className)}>
      {[...text].map((letter, index) => (
        <span
          // 같은 글자가 여러 번 나올 수 있어 위치를 key로 쓴다(문구는 단계마다 고정이다).
          key={index}
          className={cx(
            'inline-block',
            entrance === 'rise' ? 'animate-scene-rise' : 'animate-scene-slant',
          )}
          style={{ animationDelay: `${index * LETTER_STAGGER_MS + FIRST_LETTER_DELAY_MS}ms` }}
        >
          {letter}
        </span>
      ))}
    </p>
  );
}
