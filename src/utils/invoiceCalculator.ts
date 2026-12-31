// Pure BigInt-based decimal GST calculator (zero floating-point arithmetic).
// Current billing workflow: fixed 18% GST split into 9% CGST + 9% SGST (IGST = 0).

export const CGST_RATE_PERCENT = 9;
export const SGST_RATE_PERCENT = 9;
export const TOTAL_GST_RATE_PERCENT = 18;

const QUANTITY_SCALE = 1000n; // 3 decimal places
const MONEY_SCALE = 100n; // 2 decimal places (paise)
const CGST_RATE = 9n;
const SGST_RATE = 9n;

export interface InvoiceItemCalculationInput {
  quantity: string | number;
  unitPrice: string | number;
}

export interface CalculatedInvoiceItem {
  quantity: string;
  unitPrice: string;
  gstRate: string;
  taxableAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  totalTax: string;
  totalAmount: string;
}

export interface CalculatedInvoiceTotals {
  cgstRate: string;
  sgstRate: string;
  subtotal: string;
  totalCgst: string;
  totalSgst: string;
  totalIgst: string;
  totalTax: string;
  totalAmount: string;
  items: CalculatedInvoiceItem[];
}

function parseScaledDecimal(
  input: string | number,
  decimals: number
): bigint {
  const raw = typeof input === "number" ? String(input) : input.trim();
  if (!raw || !/^\d+(\.\d+)?$/.test(raw)) {
    throw new Error(`Invalid non-negative decimal value: "${raw}"`);
  }

  const [intPart, fracPart = ""] = raw.split(".");
  if (fracPart.length > decimals) {
    // Round half-up if extra precision is passed
    const keep = fracPart.slice(0, decimals);
    const nextDigit = Number(fracPart[decimals]);
    const base = BigInt(intPart + keep);
    return nextDigit >= 5 ? base + 1n : base;
  }

  const padded = fracPart.padEnd(decimals, "0");
  return BigInt(intPart + padded);
}

function formatScaled(value: bigint, decimals: number): string {
  const negative = value < 0n;
  const abs = negative ? -value : value;
  const str = abs.toString().padStart(decimals + 1, "0");
  const intPart = str.slice(0, str.length - decimals);
  const fracPart = str.slice(str.length - decimals);
  return `${negative ? "-" : ""}${intPart}.${fracPart}`;
}

function roundHalfUpDiv(numerator: bigint, denominator: bigint): bigint {
  if (numerator >= 0n) {
    return (numerator + denominator / 2n) / denominator;
  }
  return -((-numerator + denominator / 2n) / denominator);
}

export function calculateInvoiceItem(
  input: InvoiceItemCalculationInput
): CalculatedInvoiceItem {
  const qtyScaled = parseScaledDecimal(input.quantity, 3);
  const rateScaled = parseScaledDecimal(input.unitPrice, 2);

  // taxablePaise = roundHalfUp((qty * 1000) * (rate * 100) / 1000)
  const taxablePaise = roundHalfUpDiv(qtyScaled * rateScaled, QUANTITY_SCALE);
  const cgstPaise = roundHalfUpDiv(taxablePaise * CGST_RATE, 100n);
  const sgstPaise = roundHalfUpDiv(taxablePaise * SGST_RATE, 100n);
  const totalTaxPaise = cgstPaise + sgstPaise;
  const totalPaise = taxablePaise + totalTaxPaise;

  return {
    quantity: formatScaled(qtyScaled, 3),
    unitPrice: formatScaled(rateScaled, 2),
    gstRate: `${TOTAL_GST_RATE_PERCENT}.00`,
    taxableAmount: formatScaled(taxablePaise, 2),
    cgstAmount: formatScaled(cgstPaise, 2),
    sgstAmount: formatScaled(sgstPaise, 2),
    igstAmount: "0.00",
    totalTax: formatScaled(totalTaxPaise, 2),
    totalAmount: formatScaled(totalPaise, 2),
  };
}

export function calculateInvoiceTotals(
  inputs: InvoiceItemCalculationInput[]
): CalculatedInvoiceTotals {
  let subtotalPaise = 0n;
  let totalCgstPaise = 0n;
  let totalSgstPaise = 0n;
  let totalTaxPaise = 0n;
  let grandTotalPaise = 0n;

  const items = inputs.map((input) => {
    const calculated = calculateInvoiceItem(input);
    subtotalPaise += parseScaledDecimal(calculated.taxableAmount, 2);
    totalCgstPaise += parseScaledDecimal(calculated.cgstAmount, 2);
    totalSgstPaise += parseScaledDecimal(calculated.sgstAmount, 2);
    totalTaxPaise += parseScaledDecimal(calculated.totalTax, 2);
    grandTotalPaise += parseScaledDecimal(calculated.totalAmount, 2);
    return calculated;
  });

  // Verify consistency: subtotal + totalTax === grandTotal
  const expectedTotal = subtotalPaise + totalTaxPaise;
  if (grandTotalPaise !== expectedTotal) {
    grandTotalPaise = expectedTotal;
  }

  return {
    cgstRate: `${CGST_RATE_PERCENT}.00`,
    sgstRate: `${SGST_RATE_PERCENT}.00`,
    subtotal: formatScaled(subtotalPaise, 2),
    totalCgst: formatScaled(totalCgstPaise, 2),
    totalSgst: formatScaled(totalSgstPaise, 2),
    totalIgst: formatScaled(0n, 2),
    totalTax: formatScaled(totalTaxPaise, 2),
    totalAmount: formatScaled(grandTotalPaise, 2),
    items,
  };
}

export interface CalculatedReceiptTotals {
  cgstRate: string;
  sgstRate: string;
  subtotal: string;
  discountAmount: string;
  totalCgst: string;
  totalSgst: string;
  totalIgst: string;
  totalTax: string;
  totalAmount: string;
  items: CalculatedInvoiceItem[];
}

export function calculateReceiptTotals(
  inputs: InvoiceItemCalculationInput[],
  options?: { hasDiscount?: boolean; discountAmount?: string | number }
): CalculatedReceiptTotals {
  let subtotalPaise = 0n;

  const items = inputs.map((input) => {
    const qtyScaled = parseScaledDecimal(input.quantity, 3);
    const rateScaled = parseScaledDecimal(input.unitPrice, 2);
    const linePaise = roundHalfUpDiv(qtyScaled * rateScaled, QUANTITY_SCALE);
    subtotalPaise += linePaise;
    const lineStr = formatScaled(linePaise, 2);

    return {
      quantity: formatScaled(qtyScaled, 3),
      unitPrice: formatScaled(rateScaled, 2),
      gstRate: "0.00",
      taxableAmount: lineStr,
      cgstAmount: "0.00",
      sgstAmount: "0.00",
      igstAmount: "0.00",
      totalTax: "0.00",
      totalAmount: lineStr,
    };
  });

  let discountPaise = 0n;
  if (options?.hasDiscount && options.discountAmount !== undefined) {
    discountPaise = parseScaledDecimal(options.discountAmount, 2);
    if (discountPaise > subtotalPaise) {
      throw new Error("Discount amount cannot exceed receipt subtotal");
    }
  }

  const grandTotalPaise = subtotalPaise - discountPaise;

  return {
    cgstRate: "0.00",
    sgstRate: "0.00",
    subtotal: formatScaled(subtotalPaise, 2),
    discountAmount: formatScaled(discountPaise, 2),
    totalCgst: "0.00",
    totalSgst: "0.00",
    totalIgst: "0.00",
    totalTax: "0.00",
    totalAmount: formatScaled(grandTotalPaise, 2),
    items,
  };
}

export function formatIndianCurrency(value: string | number): string {
  const scaled = parseScaledDecimal(value, 2);
  const abs = scaled < 0n ? -scaled : scaled;
  const formatted = formatScaled(abs, 2);
  const [intPart, fracPart] = formatted.split(".");

  let grouped = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${groupedRest},${lastThree}`;
  }

  return `${scaled < 0n ? "-" : ""}₹${grouped}.${fracPart}`;
}

export { MONEY_SCALE, QUANTITY_SCALE };
