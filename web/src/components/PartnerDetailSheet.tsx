import { useState } from 'react'
import { ArrowSquareOut, Check, Copy, Tag } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import type { PartnerDisplay } from '@/lib/partners'
import {
  parsePartnerOffer,
  partnerDiscountCta,
  partnerHasActiveOffer,
} from '@/lib/partnerOffer'

type PartnerDetailSheetProps = {
  partner: PartnerDisplay | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

function CopyCouponButton({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => void handleCopy()}
      className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-brand-300/40 bg-neutral-100 px-3 py-2 text-sm font-bold text-brand-500 transition-colors hover:bg-brand-100"
    >
      <span className="font-mono tracking-wider">{code}</span>
      {copied ? (
        <Check size={16} weight="bold" aria-hidden />
      ) : (
        <Copy size={16} weight="bold" aria-hidden />
      )}
      <span className="sr-only">{copied ? 'Cupom copiado' : 'Copiar cupom'}</span>
    </button>
  )
}

export function PartnerDetailSheet({
  partner,
  open,
  onOpenChange,
}: PartnerDetailSheetProps) {
  if (!partner) return null

  const parsed = parsePartnerOffer(partner.offerText)
  const couponCode = partner.couponCode || parsed.couponCode
  const ctaLabel = partnerDiscountCta({
    siteUrl: partner.siteUrl,
    offerText: partner.offerText,
    couponCode,
    hasCoupon: partner.hasCoupon,
  })
  const hasOffer = partnerHasActiveOffer({
    offerText: partner.offerText,
    couponCode,
    hasCoupon: partner.hasCoupon,
  })
  const heading =
    parsed.label ?? (parsed.linkOnly ? 'Desconto pelo link' : null)
  const longBenefit = Boolean(heading && heading.length > 72 && !couponCode)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="p-0 sm:max-w-md">
        <div className="flex h-48 shrink-0 items-center justify-center border-b border-neutral-500/10 bg-gradient-to-br from-brand-100/80 via-neutral-100 to-complementary-100/50 px-10">
          {partner.logo ? (
            <img
              src={partner.logo}
              alt=""
              className="max-h-28 max-w-[78%] object-contain"
            />
          ) : (
            <span className="text-center text-lg font-black tracking-[-0.03em] text-neutral-500">
              {partner.name}
            </span>
          )}
        </div>

        <SheetHeader>
          <p className="text-xs font-bold tracking-[0.2em] text-brand-400 uppercase">
            Parceria
          </p>
          <SheetTitle>{partner.name}</SheetTitle>
          <SheetDescription>
            {hasOffer
              ? 'Benefício ativo para a comunidade da VagasUX.'
              : 'Parceiro ativo da comunidade da VagasUX.'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {hasOffer ? (
            <section
              aria-labelledby="partner-offer-title"
              className="rounded-2xl border border-brand-200/50 bg-brand-100/35 px-4 py-4"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-brand-500">
                <Tag size={18} weight="duotone" aria-hidden />
                <h3 id="partner-offer-title">
                  {longBenefit
                    ? 'Benefício da parceria'
                    : (heading ?? 'Oferta da parceria')}
                </h3>
              </div>

              {longBenefit ? (
                <p className="mt-2 text-sm leading-relaxed text-neutral-400">
                  {heading}
                </p>
              ) : null}

              {parsed.linkOnly ? (
                <p className="mt-3 text-sm leading-relaxed text-neutral-400">
                  O desconto já está no link da parceria.
                </p>
              ) : null}

              {couponCode ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="min-w-0 flex-1 text-sm leading-relaxed text-neutral-400">
                    Copie o cupom e use no checkout.
                  </p>
                  <CopyCouponButton code={couponCode} />
                </div>
              ) : null}
            </section>
          ) : (
            <section className="rounded-2xl border border-dashed border-neutral-500/15 bg-brand-100/20 px-5 py-6">
              <p className="text-sm font-semibold text-neutral-400">
                Esta parceria ainda não tem um cupom ativo.
              </p>
            </section>
          )}
        </div>

        {ctaLabel && partner.siteUrl ? (
          <SheetFooter>
            <Button asChild variant="guia" size="guia" className="w-full sm:w-auto">
              <a href={partner.siteUrl} target="_blank" rel="noopener noreferrer">
                {ctaLabel}
                <ArrowSquareOut size={16} weight="bold" aria-hidden />
              </a>
            </Button>
          </SheetFooter>
        ) : null}
      </SheetContent>
    </Sheet>
  )
}
