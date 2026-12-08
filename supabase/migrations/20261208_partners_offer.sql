-- Cupom and discount link from the Notion Parceiros database.
-- Omitted offer params keep the current value, so the collector that
-- still sends only the original arguments does not wipe a backfill.
-- An empty string clears the text.

alter table public.partners
  add column if not exists offer_text text,
  add column if not exists coupon_code text,
  add column if not exists has_coupon boolean;

drop function if exists public.upsert_partner(text, text, text, text, text);

create function public.upsert_partner(
  p_notion_page_id text,
  p_slug text,
  p_name text,
  p_logo_url text default null,
  p_site_url text default null,
  p_offer_text text default null,
  p_coupon_code text default null,
  p_has_coupon boolean default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.partners;
begin
  if p_notion_page_id is null or btrim(p_notion_page_id) = '' then
    raise exception 'notion_page_id is required';
  end if;
  if p_slug is null or btrim(p_slug) = '' then
    raise exception 'slug is required';
  end if;
  if p_name is null or btrim(p_name) = '' then
    raise exception 'name is required';
  end if;

  insert into public.partners (
    notion_page_id,
    slug,
    name,
    logo_url,
    site_url,
    offer_text,
    coupon_code,
    has_coupon,
    is_active,
    synced_at,
    updated_at
  )
  values (
    btrim(p_notion_page_id),
    btrim(p_slug),
    btrim(p_name),
    nullif(btrim(p_logo_url), ''),
    nullif(btrim(p_site_url), ''),
    nullif(btrim(p_offer_text), ''),
    nullif(btrim(p_coupon_code), ''),
    p_has_coupon,
    true,
    now(),
    now()
  )
  on conflict (notion_page_id) do update
  set
    slug = excluded.slug,
    name = excluded.name,
    logo_url = coalesce(excluded.logo_url, public.partners.logo_url),
    site_url = excluded.site_url,
    offer_text = case
      when p_offer_text is null then public.partners.offer_text
      else nullif(btrim(p_offer_text), '')
    end,
    coupon_code = case
      when p_coupon_code is null then public.partners.coupon_code
      else nullif(btrim(p_coupon_code), '')
    end,
    has_coupon = coalesce(p_has_coupon, public.partners.has_coupon),
    is_active = true,
    synced_at = now(),
    updated_at = now()
  returning * into v_row;

  return jsonb_build_object('action', 'upserted', 'partner', to_jsonb(v_row));
end;
$$;

revoke all on function public.upsert_partner(text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
grant execute on function public.upsert_partner(text, text, text, text, text, text, text, boolean) to service_role;

-- Snapshot of Cupom/Oferta, Possui cupom? and Site from Notion on 2026-12-08.
update public.partners as p
set
  offer_text = v.offer_text,
  coupon_code = v.coupon_code,
  has_coupon = v.has_coupon,
  site_url = coalesce(v.site_url, p.site_url),
  updated_at = now()
from (
  values
    ('Akilomba', '15% de desconto através do link', null::text, true, 'https://akilomba.pagtickets.com.br/festival-akilomba-2026__22821/?d=vagasux15'),
    ('Alura/FIAP/PM3', '15% de desconto através do link', null, true, 'https://www.alura.com.br/promocao/comunidade15'),
    ('Banco Carrefour', null, null, false, 'https://www.carrefoursolucoes.com.br/'),
    ('Beatriz Miranda', '10% de desconto com o cupom VAGASUX10', 'VAGASUX10', true, 'https://beamirandaclasses.framer.website/'),
    ('Casa do Código', 'Através do link', null, true, 'http://parceiro.casadocodigo.com.br/r/pE4G'),
    ('CDX26 Caipira Design Experience', '10% de desconto com o cupom VAGAS10', 'VAGAS10', true, 'https://www.instagram.com/cdx.conf/'),
    ('Design & Dendê', '10% de desconto com o cupom VAGAS10', 'VAGAS10', true, 'https://www.even3.com.br/festival-designdende-579267/'),
    ('Design Circuit', '10% de desconto com o cupom VAGAS&DC', 'VAGAS&DC', true, 'https://go.hotmart.com/R97692354M'),
    ('Design Estratégico - Gabriel Pinheiro', '10% de desconto com o cupom vagasux', 'vagasux', true, 'https://punkmetrics.com/courses/design-estrategico/#saiba-mais'),
    ('DesignOps Lab', '15% de desconto com o cupom VAGASUX', 'VAGASUX', true, 'https://cursos.designopslab.com/'),
    ('Detach!', '15% de desconto com o cupom vag4s-ux-15', 'vag4s-ux-15', true, 'https://www.detach.com.br/'),
    ('DEXCONF', '10% de desconto através do link', null, true, 'https://www.sympla.com.br/evento/dexconf-2026/3304679?d=vagasux'),
    ('Eros Sester', '25% de desconto com o cupom VAGASUX25', 'VAGASUX25', true, 'https://hotmart.com/pt-br/marketplace/produtos/antropologia-inovacao-e-ux-design-trazendo-a-etnografia-para-mais-perto-do-seu-dia-a-dia/H91956086I'),
    ('Floripa Design Days', '10% de desconto com o cupom VAGASUX10', 'VAGASUX10', true, 'https://www.sympla.com.br/evento/floripa-design-days-2026-fdd26/2888984'),
    ('House of Research', '5% de desconto com o cupom VAGASUX', 'VAGASUX', true, 'https://www.instagram.com/grupodeestudos.br/'),
    ('Husky', 'Primeiro pagamento grátis sem taxa para primeiro acesso na plataforma Husky para enviar ou receber transferências internacionais no Brasil.', null, false, 'https://www.husky.io/?ref=vagasux'),
    ('Mergo', '10% de desconto com o cupom VAGASUX10', 'VAGASUX10', true, 'https://www.mergo.com.br/'),
    ('Novatec', '30% de desconto com o cupom VAGASUX', 'VAGASUX', true, 'https://www.novatec.com.br/'),
    ('PCamp', '10% de desconto com o cupom VAGASUX10', 'VAGASUX10', true, 'https://www.productcamp.com.br/'),
    ('PM3 Summit', '20% de desconto com o cupom VAGASUX', 'VAGASUX', true, 'https://pm3summit.com.br/'),
    ('PrograMaria', '15% de desconto para o Summit com o cupom VAGASUX15', 'VAGASUX15', true, 'https://www.programaria.org/'),
    ('Save me teacher', '10% de desconto com o cupom VAGASUX10', 'VAGASUX10', true, 'https://savemeteacher.com/metodo-save-me-teacher-comunidade-vagasux'),
    ('Techstars Startup Weekend', '20% de desconto com o cupom VAGASUX20', 'VAGASUX20', true, 'https://luma.com/7n3ksmv5'),
    ('TheStarter', '15% de desconto com o cupom VAGAS15', 'VAGAS15', true, 'https://www.thestarter.io/'),
    ('UX Design e Research (UXNOW)', 'R$97 de desconto com o cupom VAGASUX', 'VAGASUX', true, 'https://uxnow.com.br/curso-ux-design-e-research/'),
    ('UX Metrics', '10% de desconto com o cupom MDP10', 'MDP10', true, 'https://uxmetrics.com.br/'),
    ('UX WRITING 101', '15% de desconto com o cupom VAGASUX15', 'VAGASUX15', true, 'https://teehschwarz.com/uxw101/'),
    ('UXCO', '10% de desconto com o cupom VAGASUX', 'VAGASUX', true, 'https://hotm.io/vagasux-uxco'),
    ('UXCONFBR', '10% de desconto através do link', null, true, 'https://www.sympla.com.br/uxconf-br-2026__3179226?afid=109196')
) as v(name, offer_text, coupon_code, has_coupon, site_url)
where p.name = v.name
  and p.is_active = true;
