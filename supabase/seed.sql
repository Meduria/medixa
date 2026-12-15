-- Create the IHB product record. This does not activate paid checkout.
insert into public.products (slug, name, description, product_type, price_egp, billing_period, active)
values ('ihb-q-bank', 'IHB Question Bank', 'Complete 500-question IHB question bank', 'question_bank', 99, 'one_time', true)
on conflict (slug) do update
set name = excluded.name,
    description = excluded.description,
    product_type = excluded.product_type,
    price_egp = excluded.price_egp,
    billing_period = excluded.billing_period,
    active = true;
