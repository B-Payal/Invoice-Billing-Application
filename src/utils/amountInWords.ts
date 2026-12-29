// Converts monetary amounts into Indian currency words using Thousand, Lakh, and Crore.

const ONES = [
  "",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function twoDigitsToWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one ? `${TENS[ten]} ${ONES[one]}` : TENS[ten];
}

function threeDigitsToWords(n: number): string {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
  }
  if (rest > 0) {
    parts.push(twoDigitsToWords(rest));
  }
  return parts.join(" ");
}

function integerToIndianWords(num: bigint): string {
  if (num === 0n) return "Zero";

  const parts: string[] = [];
  let remaining = num;

  // Handle arbitrarily large crore segments (e.g., Hundred Crore)
  const crores = remaining / 10000000n;
  remaining %= 10000000n;
  if (crores > 0n) {
    parts.push(`${integerToIndianWords(crores)} Crore`);
  }

  const lakhs = Number(remaining / 100000n);
  remaining %= 100000n;
  if (lakhs > 0) {
    parts.push(`${twoDigitsToWords(lakhs)} Lakh`);
  }

  const thousands = Number(remaining / 1000n);
  remaining %= 1000n;
  if (thousands > 0) {
    parts.push(`${twoDigitsToWords(thousands)} Thousand`);
  }

  const hundreds = Number(remaining);
  if (hundreds > 0) {
    parts.push(threeDigitsToWords(hundreds));
  }

  return parts.join(" ").trim();
}

export function amountToIndianWords(input: string | number): string {
  const raw = typeof input === "number" ? input.toFixed(2) : input.trim();
  if (!raw || !/^-?\d+(\.\d+)?$/.test(raw)) {
    return "Zero Rupees Only";
  }

  const negative = raw.startsWith("-");
  const unsigned = negative ? raw.slice(1) : raw;
  const [intStr, fracStr = ""] = unsigned.split(".");

  let rupees = BigInt(intStr || "0");
  let paise = 0;

  if (fracStr.length === 1) {
    paise = Number(fracStr) * 10;
  } else if (fracStr.length === 2) {
    paise = Number(fracStr);
  } else if (fracStr.length > 2) {
    const base = Number(fracStr.slice(0, 2));
    const roundUp = Number(fracStr[2]) >= 5 ? 1 : 0;
    paise = base + roundUp;
    if (paise >= 100) {
      paise -= 100;
      rupees += 1n;
    }
  }

  const prefix = negative ? "Minus " : "";
  const rupeeLabel = rupees === 1n ? "Rupee" : "Rupees";

  if (rupees === 0n && paise === 0) {
    return "Zero Rupees Only";
  }

  const segments: string[] = [];
  if (rupees > 0n) {
    segments.push(`${integerToIndianWords(rupees)} ${rupeeLabel}`);
  }
  if (paise > 0) {
    const paisaLabel = paise === 1 ? "Paisa" : "Paise";
    const paiseText = `${twoDigitsToWords(paise)} ${paisaLabel}`;
    if (rupees > 0n) {
      segments.push(`and ${paiseText}`);
    } else {
      segments.push(paiseText);
    }
  }

  return `${prefix}${segments.join(" ")} Only`;
}
