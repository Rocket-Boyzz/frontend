import { useId } from 'react';
import { Icon } from '../ui';
import { cx } from '../ui/classNames';
import {
  ACCOUNT_HOLDER,
  BANKS,
  DEPOSIT_CONFIRM_TEXT,
  EASY_PAY_APPS,
  VIRTUAL_ACCOUNT_NUMBER,
  type BankId,
  type EasyPayAppId,
} from './paymentDetailOptions';

/*
 * SCR-009 결제 수단 상세 영역(Figma 섹션 831:5608). 간편결제(데스크톱 831:5609, 모바일 831:6033)와
 * 무통장 입금(831:5816, 831:6080)을 고르면 그 수단 바로 아래에 펼쳐진다. 가상 카드 고르기(128:1597)와 같은 구조다:
 * 칸 3개를 가로로(gap 8) 놓고, 칸은 padding 10/12·글자 사이 14·radius 8, 고른 칸은 action/primary 3px 테두리가 크기에 더해진다.
 * 결제 앱 실행·계좌 이체 같은 연동은 없고 고른 이름만 주문 요청의 payLabel로 넘긴다(D23).
 */

/** 키보드 포커스. 라디오는 화면에서 숨기고(sr-only) 칸(label)에 :has()로 FOCUS_RING과 같은 외곽선을 그린다. */
const TILE_FOCUS_RING =
  'has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary';

export function EasyPayPicker({
  appId,
  onAppChange,
}: {
  appId: EasyPayAppId;
  onAppChange: (appId: EasyPayAppId) => void;
}) {
  const name = useId();
  const noteId = useId();
  return (
    <fieldset aria-describedby={noteId} className="flex min-w-0 flex-col gap-2">
      <legend className="sr-only">결제 앱 고르기</legend>
      {/* 고른 칸은 3px 테두리가 크기에 더해져 Figma(831:6056 118×81, 나머지 112×75)처럼 조금 더 크다. */}
      <div className="flex items-start gap-2">
        {EASY_PAY_APPS.map((app) => {
          const isSelected = appId === app.id;
          return (
            // 색이 채워진 조작 요소라 hover는 상태 레이어(규칙 3). 칸(label)이 바로 줄의 flex 항목이어야 테두리가 크기에 더해진다.
            <label
              key={app.id}
              className={cx(
                'relative flex min-w-0 flex-1 cursor-pointer flex-col gap-3.5 overflow-hidden rounded-md px-3 py-2.5',
                'after:pointer-events-none after:absolute after:inset-0',
                TILE_FOCUS_RING,
                app.tileClassName,
                isSelected ? 'border-3 border-primary' : 'hover:after:state-dim',
              )}
            >
              <input
                type="radio"
                name={name}
                value={app.id}
                checked={isSelected}
                onChange={() => onAppChange(app.id)}
                className="sr-only"
              />
              <span className="text-panel whitespace-nowrap">{app.wordmark}</span>
              <span className="text-caption whitespace-nowrap">{app.name}</span>
              {/*
                고른 앱 칸의 체크 배지(839:6008): 지름 20px 흰 원 안에 Icon/Check/14, 체크 색 action/primary.
                Figma 위치는 칸 바깥 가장자리에서 위·오른쪽 8px인데, absolute는 3px 테두리 안쪽 기준이라 5px(top-1.25)로 둔다.
                장식이라 숨기고 선택 상태는 라디오가 전달한다.
              */}
              {isSelected && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1.25 right-1.25 flex size-5 items-center justify-center rounded-full bg-surface text-primary"
                >
                  <Icon name="check" size={14} />
                </span>
              )}
            </label>
          );
        })}
      </div>
      <p id={noteId} className="text-caption break-keep text-cap">
        가상 간편결제예요. 결제 앱 없이 바로 결제돼요.
      </p>
    </fieldset>
  );
}

export function BankTransferPicker({
  bankId,
  onBankChange,
}: {
  bankId: BankId;
  onBankChange: (bankId: BankId) => void;
}) {
  const name = useId();
  const noteId = useId();
  const selectedBank = BANKS.find((bank) => bank.id === bankId) ?? BANKS[0];
  return (
    <fieldset aria-describedby={noteId} className="flex min-w-0 flex-col gap-2">
      <legend className="sr-only">은행 고르기</legend>
      {/* 고른 칸은 bg/tint + 3px(831:5897), 나머지는 흰 바탕 + border/default 1px(831:5900). 두 칸의 높이 차이(78/74)는 테두리 두께 차이다. */}
      <div className="flex items-start gap-2">
        {BANKS.map((bank) => {
          const isSelected = bankId === bank.id;
          return (
            // 흰 바탕 조작 요소라 hover는 bg/sunken(규칙 2). 고른 칸은 Figma 값 그대로 둔다.
            <label
              key={bank.id}
              className={cx(
                'flex min-w-0 flex-1 cursor-pointer flex-col gap-3.5 rounded-md px-3 py-2.5',
                TILE_FOCUS_RING,
                isSelected
                  ? 'border-3 border-primary bg-tint'
                  : 'border border-line bg-surface hover:bg-sunk',
              )}
            >
              <input
                type="radio"
                name={name}
                value={bank.id}
                checked={isSelected}
                onChange={() => onBankChange(bank.id)}
                className="sr-only"
              />
              <span className="text-body-sm-strong whitespace-nowrap text-fg">{bank.name}</span>
              <span className="text-caption whitespace-nowrap text-cap">가상 계좌</span>
            </label>
          );
        })}
      </div>
      {/* 가상 계좌 정보 상자(831:6023): bg/sunken·radius 8·padding 14/16·줄 사이 8. 왼쪽 라벨은 Caption, 오른쪽 값은 Body/Small Strong. */}
      <dl className="m-0 flex flex-col gap-2 rounded-md bg-sunk px-4 py-3.5">
        <AccountRow label="입금 계좌" value={`${selectedBank.name} ${VIRTUAL_ACCOUNT_NUMBER}`} />
        <AccountRow label="예금주" value={ACCOUNT_HOLDER} />
        {/* 입금 확인 값만 Body/Small Regular·text/caption 색이다(831:6032). */}
        <AccountRow label="입금 확인" value={DEPOSIT_CONFIRM_TEXT} isMuted />
      </dl>
      <p id={noteId} className="text-caption break-keep text-cap">
        실제 계좌가 아니에요. 돈을 보내지 말고 결제하기만 눌러 주세요.
      </p>
    </fieldset>
  );
}

function AccountRow({
  label,
  value,
  isMuted = false,
}: {
  label: string;
  value: string;
  isMuted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="shrink-0 text-caption whitespace-nowrap text-cap">{label}</dt>
      <dd
        className={cx(
          'm-0 text-right',
          isMuted ? 'text-body-sm text-cap' : 'text-body-sm-strong text-fg',
        )}
      >
        {value}
      </dd>
    </div>
  );
}
