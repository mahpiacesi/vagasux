import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  parsePartnerOffer,
  partnerDiscountCta,
} from '../src/lib/partnerOffer'

describe('parsePartnerOffer', () => {
  it('splits a discount label from the coupon code', () => {
    assert.deepEqual(
      parsePartnerOffer('10% de desconto com o cupom VAGASUX10'),
      {
        label: '10% de desconto',
        couponCode: 'VAGASUX10',
        linkOnly: false,
      },
    )
  })

  it('keeps symbols that belong to the code', () => {
    assert.equal(
      parsePartnerOffer('10% de desconto com o cupom VAGAS&DC').couponCode,
      'VAGAS&DC',
    )
    assert.equal(
      parsePartnerOffer('15% de desconto com o cupom vag4s-ux-15').couponCode,
      'vag4s-ux-15',
    )
  })

  it('treats a link-only offer as a discount without a code', () => {
    assert.deepEqual(parsePartnerOffer('15% de desconto através do link'), {
      label: '15% de desconto',
      couponCode: null,
      linkOnly: true,
    })
    assert.deepEqual(parsePartnerOffer('Através do link'), {
      label: null,
      couponCode: null,
      linkOnly: true,
    })
  })

  it('keeps a benefit that is not a coupon', () => {
    const text =
      'Primeiro pagamento grátis sem taxa para primeiro acesso na plataforma Husky.'
    assert.deepEqual(parsePartnerOffer(text), {
      label: text,
      couponCode: null,
      linkOnly: false,
    })
  })
})

describe('partnerDiscountCta', () => {
  it('asks for the discount when the partnership has a coupon or a link offer', () => {
    assert.equal(
      partnerDiscountCta({
        siteUrl: 'https://example.com',
        offerText: '15% de desconto através do link',
        couponCode: null,
        hasCoupon: true,
      }),
      'Acessar desconto',
    )
  })

  it('asks for the site when there is no discount', () => {
    assert.equal(
      partnerDiscountCta({
        siteUrl: 'https://example.com',
        offerText: 'Primeiro pagamento grátis.',
        couponCode: null,
        hasCoupon: false,
      }),
      'Acessar site',
    )
  })

  it('hides the action when there is no link', () => {
    assert.equal(
      partnerDiscountCta({
        siteUrl: null,
        offerText: '10% de desconto com o cupom VAGASUX',
        couponCode: 'VAGASUX',
        hasCoupon: true,
      }),
      null,
    )
  })
})
