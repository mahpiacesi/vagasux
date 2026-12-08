export type PartnerOffer = {
  label: string | null
  couponCode: string | null
  linkOnly: boolean
}

const COUPON_CODE = /cupom\s+([A-Za-z0-9&_+-]+)/i
const BEFORE_COUPON = /^(.*?)\s+com o cupom\b/i
const THROUGH_LINK = /atrav[eé]s do link/i

/** Reads the Notion field `Cupom/Oferta` into a short label and an optional code. */
export function parsePartnerOffer(
  offerText: string | null | undefined,
): PartnerOffer {
  const raw = offerText?.replace(/\s+/g, ' ').trim() ?? ''
  if (!raw) return { label: null, couponCode: null, linkOnly: false }

  const couponCode = raw.match(COUPON_CODE)?.[1] ?? null
  const beforeCoupon = raw.match(BEFORE_COUPON)?.[1]?.trim()
  let label = beforeCoupon || raw
  const linkOnly = THROUGH_LINK.test(raw) && !couponCode

  if (linkOnly) {
    label = label.replace(/\s*atrav[eé]s do link\.?$/i, '').trim()
  }

  return { label: label || null, couponCode, linkOnly }
}

export function partnerHasActiveOffer(input: {
  offerText: string | null
  couponCode: string | null
  hasCoupon: boolean
}): boolean {
  const parsed = parsePartnerOffer(input.offerText)
  return Boolean(
    input.hasCoupon ||
      input.couponCode ||
      parsed.couponCode ||
      parsed.linkOnly ||
      parsed.label,
  )
}

export function partnerDiscountCta(input: {
  siteUrl: string | null
  offerText: string | null
  couponCode: string | null
  hasCoupon: boolean
}): 'Acessar desconto' | 'Acessar site' | null {
  if (!input.siteUrl) return null
  const parsed = parsePartnerOffer(input.offerText)
  if (
    input.hasCoupon ||
    input.couponCode ||
    parsed.couponCode ||
    parsed.linkOnly ||
    /desconto/i.test(input.offerText ?? '')
  ) {
    return 'Acessar desconto'
  }
  return 'Acessar site'
}
