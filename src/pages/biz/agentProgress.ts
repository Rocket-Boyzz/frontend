import type { AnalysisAgentStatus } from './ideaAnalysisTypes';

export interface AgentProgressItem {
  name: string;
  status: AnalysisAgentStatus;
}

/**
 * 에이전트별 진행(대기→진행 중→완료·오류)을 한 문장으로 요약한다. 화면 읽기 프로그램용 알림 문구다.
 * 모두 대기면 빈 문구, 진행 중이면 끝난 개수, 모두 끝나면 완료, 오류가 있으면 오류가 난 에이전트 이름이다.
 */
export function agentProgressMessage(label: string, agents: readonly AgentProgressItem[]): string {
  if (agents.every((agent) => agent.status === 'waiting')) return '';
  const isActive = agents.some((agent) => agent.status === 'waiting' || agent.status === 'running');
  if (isActive) {
    const finished = agents.filter(
      (agent) => agent.status !== 'waiting' && agent.status !== 'running',
    );
    return `${label} 진행 중 · ${agents.length}개 중 ${finished.length}개 끝남`;
  }
  const failed = agents.filter((agent) => agent.status === 'error');
  if (failed.length > 0) return `${label} 오류: ${failed.map((agent) => agent.name).join(', ')}`;
  return `${label} 완료`;
}
