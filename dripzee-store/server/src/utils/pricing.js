const DEFAULT_FREE_SHIPPING_THRESHOLD = 2999;
const DEFAULT_SHIPPING_CHARGE = 149;

/**
 * Authoritative server-side pricing calculation in INR.
 * Reads store shipping configuration and never trusts client-submitted prices or totals.
 */
function calculateOrderPricing(lineItems, settings = null) {
  const shippingCharge =
    settings && settings.shippingCharge !== undefined
      ? Number(settings.shippingCharge)
      : DEFAULT_SHIPPING_CHARGE;
  const freeShippingThreshold =
    settings && settings.freeShippingThreshold !== undefined
      ? Number(settings.freeShippingThreshold)
      : DEFAULT_FREE_SHIPPING_THRESHOLD;

  const subtotal = lineItems.reduce(
    (sum, item) => sum + Number(item.unitPrice) * Number(item.quantity),
    0
  );

  const qualifiesFree =
    subtotal === 0 ||
    (freeShippingThreshold > 0 && subtotal >= freeShippingThreshold);

  const shippingFee = qualifiesFree ? 0 : shippingCharge;
  const total = subtotal + shippingFee;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    shippingFee: Math.round(shippingFee * 100) / 100,
    total: Math.round(total * 100) / 100,
    currency: 'INR',
    shippingCharge,
    freeShippingThreshold,
  };
}

module.exports = {
  DEFAULT_FREE_SHIPPING_THRESHOLD,
  DEFAULT_SHIPPING_CHARGE,
  calculateOrderPricing,
};
