-- Names parsed from voucher titles like "תווי קנייה לרשת ולאתר עגליס" kept the connector words.
update public.stores
set name_he = btrim(regexp_replace(name_he, '^(?:ו?לרשת(?:\s+חנויות)?|ו?לאתר(?:\s+הסחר)?|ו?ברשת)(?:\s+ו?(?:לאתר|לרשת))?\s+', ''))
where name_he ~ '^(?:ו?לרשת|ו?לאתר|ו?ברשת)\s';
