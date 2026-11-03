import { useState } from 'react';
import { IdeaInputPage, type IdeaInputPageProps } from '../biz/IdeaInputPage';

/**
 * SCR-017 미리보기. 한 줄 소개를 입력해 볼 수 있게 미리보기 안에서만 값을 들고 있는다.
 * 분석 시작·임시 저장·탭은 아무 일도 하지 않는다(실제 흐름은 /biz/create에서 본다).
 */
export function IdeaInputPreview({
  initialOneLiner = '',
  ...props
}: Partial<Omit<IdeaInputPageProps, 'oneLiner' | 'onOneLinerChange'>> & {
  initialOneLiner?: string;
}) {
  const [oneLiner, setOneLiner] = useState(initialOneLiner);
  return (
    <IdeaInputPage
      analysis={{ status: 'idle' }}
      onStart={() => {}}
      onSaveDraft={() => {}}
      {...props}
      oneLiner={oneLiner}
      onOneLinerChange={setOneLiner}
    />
  );
}
