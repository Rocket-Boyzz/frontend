import { generatePath } from 'react-router';
import { ROUTES } from '../../routes/paths';

/** 월드컵 한 판 주소. 예: /worldcup/{worldCupId} */
export function worldCupPlayPath(worldCupId: string): string {
  return generatePath(ROUTES.worldCupPlay.path, { worldCupId });
}
