// Pais Plus (paisplus.co.il) — Mifal HaPais subscribers' club, same platform as Tov+.
// robots.txt: Allow / ; disallows /search /member /user /cart /payment /order /giveaway only.
import { makeCollector } from './_clubplatform.mjs';

export const club = 'pais';
// Blocked from GitHub's US runners (Link11 WAF) — run locally.
export const cloudOk = false;
export const collect = makeCollector('https://paisplus.co.il');
