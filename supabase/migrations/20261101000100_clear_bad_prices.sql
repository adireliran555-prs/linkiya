-- The first price reader sometimes stored a quantity ("1") as the price; clear those so the app re-reads them.
update public.items set price = null, currency = null where price is not null and price <= 1;
