// Tov+ (tovplus.org.il) — state employees' club: vouchers / codes / tickets at a club price.
// robots.txt: Allow / ; disallows /search /member /user /cart /payment /order /giveaway only.
import { makeCollector } from './_clubplatform.mjs';

export const club = 'tovplus';
// Only hands sessions to Israeli IPs (GitHub runners get none) — run locally.
export const cloudOk = false;
export const collect = makeCollector('https://www.tovplus.org.il');
