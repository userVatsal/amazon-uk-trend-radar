update keywords
set wiki_title = 'Clothes hanger', wiki_relation = 'related'
where lower(phrase) = lower('Velvet hangers')
  and (wiki_title is null or wiki_title = 'Clothes hanger');
