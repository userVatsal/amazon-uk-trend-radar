alter table keywords add column if not exists wiki_relation text;

alter table uk_trending add column if not exists sort_order integer;

update keywords set wiki_title = 'Gift basket', wiki_relation = 'related'
where lower(phrase) = lower('Valentine''s gift basket');

update keywords set wiki_title = 'Artificial plants', wiki_relation = 'related'
where lower(phrase) = lower('Artificial rose bouquet');

update keywords set wiki_title = 'Paint by number', wiki_relation = 'related'
where lower(phrase) = lower('Kids paint-your-own canvas kit');

update keywords set wiki_title = 'Water bottle', wiki_relation = 'related'
where lower(phrase) = lower('2 litre water bottle with time markers');

update keywords set wiki_title = 'Jewelry box', wiki_relation = 'related'
where lower(phrase) = lower('Velvet jewellery box');

update keywords set wiki_title = 'Clothes rail', wiki_relation = 'related'
where lower(phrase) = lower('Hanging wardrobe organiser');

update keywords set wiki_relation = 'close'
where wiki_title is not null and wiki_relation is null;

insert into source_status (source, ok, message)
values ('wikipedia', false, 'Not refreshed yet')
on conflict (source) do nothing;
