import type { Invoice } from "../types";

interface InvoicePreviewProps {
  invoice: Invoice;
}

function splitRupeesPaise(value: string): { rs: string; p: string } {
  const num = Number(value);
  const fixed = num.toFixed(2);
  const negative = fixed.startsWith("-");
  const unsigned = negative ? fixed.slice(1) : fixed;
  const [intPart, fracPart] = unsigned.split(".");

  let grouped = intPart;
  if (intPart.length > 3) {
    const lastThree = intPart.slice(-3);
    const rest = intPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
    grouped = `${rest},${lastThree}`;
  }

  return {
    rs: `${negative ? "-" : ""}${grouped}`,
    p: fracPart,
  };
}

function formatRate(value: string): string {
  const { rs, p } = splitRupeesPaise(value);
  return `${rs}.${p}`;
}

function formatQty(value: string): string {
  return Number(value).toFixed(3).replace(/\.?0+$/, "");
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

const DEFAULT_TERMS =
  "1. Goods once sold will not be taken back.\n2. All Subject to local Jurisdiction.\nE.& O.E.";

export function InvoicePreview({ invoice }: InvoicePreviewProps) {
  const subtotal = splitRupeesPaise(invoice.subtotal);
  const sgst = splitRupeesPaise(invoice.totalSgst);
  const cgst = splitRupeesPaise(invoice.totalCgst);
  const grandTotal = splitRupeesPaise(invoice.totalAmount);

  const bankHeader = [invoice.businessBankName, invoice.businessBankBranch]
    .filter(Boolean)
    .join(", ");

  const fullFirmAddress = [
    invoice.businessAddress,
    `${invoice.businessState} (${invoice.businessStateCode})`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="print-sheet relative mx-auto w-full max-w-[210mm] border-[1.5px] border-black bg-white font-sans text-black">
      {/* Subtle watermark for non-finalized invoices */}
      {invoice.status !== "FINALIZED" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
        >
          <span
            className={`-rotate-30 select-none text-7xl font-black tracking-widest opacity-15 ${
              invoice.status === "CANCELLED" ? "text-red-700" : "text-amber-600"
            }`}
          >
            {invoice.status}
          </span>
        </div>
      )}

      {/* HEADER — exact reproduction of bill book layout */}
      <div className="px-3.5 pt-2.5 pb-2">
        <div className="grid grid-cols-3 items-baseline text-[11px] font-bold leading-tight">
          <div className="text-left whitespace-nowrap">
            GSTIN <span className="ml-1 font-mono">{invoice.businessGstin}</span>
          </div>
          <div className="text-center text-xs font-bold">Tax Invoice</div>
          <div className="text-right whitespace-nowrap">
            {invoice.businessPhone ? `M. ${invoice.businessPhone}` : ""}
          </div>
        </div>

        <div className="mt-1.5 text-center leading-tight">
          <h1 className="text-[26px] font-extrabold uppercase tracking-wider">
            {invoice.businessLegalName}
          </h1>
          <p className="mx-auto mt-0.5 max-w-[85%] whitespace-pre-line text-[11px] font-bold">
            {fullFirmAddress}
          </p>
        </div>

        {/* Invoice No. & Dated */}
        <div className="mt-2.5 flex items-baseline justify-between gap-6 text-xs">
          <div className="whitespace-nowrap">
            <span>Invoice No.</span>
            <span className="ml-2 font-mono text-[15px] font-bold">
              {invoice.invoiceNumber ?? "DRAFT"}
            </span>
          </div>
          <div className="flex w-[195px] items-baseline gap-1.5">
            <span className="shrink-0">Dated</span>
            <span className="flex-1 border-b border-dotted border-black pb-[1px] text-center font-semibold">
              {formatDate(invoice.invoiceDate)}
            </span>
          </div>
        </div>

        {/* Recipient / Delivery / State Code / Reverse Charge dotted rows */}
        <div className="mt-2.5 space-y-[7px] text-[11.5px] leading-snug">
          <div className="flex items-baseline gap-1">
            <span className="shrink-0">Full Name &amp; Address of Recipient</span>
            <span className="flex-1 border-b border-dotted border-black px-2 pb-[1px] font-semibold">
              {[
                invoice.clientName,
                invoice.clientPhone ? `Ph: ${invoice.clientPhone}` : null,
              ]
                .filter(Boolean)
                .join("  ") || "\u00A0"}
            </span>
          </div>

          <div className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate border-b border-dotted border-black px-1 pb-[1px]">
              {invoice.clientAddress || "\u00A0"}
            </span>
            <div className="flex w-[42%] shrink-0 items-baseline gap-1">
              <span className="shrink-0">GSTIN</span>
              <span className="flex-1 border-b border-dotted border-black px-1 pb-[1px] font-mono font-semibold">
                {invoice.clientGstin || "\u00A0"}
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="shrink-0">Address of Delivery</span>
            <span className="flex-1 border-b border-dotted border-black px-2 pb-[1px]">
              {invoice.clientAddress || "\u00A0"}
            </span>
          </div>

          <div className="flex items-baseline gap-1.5">
            <span className="w-[22%] shrink-0 border-b border-dotted border-black">
              &nbsp;
            </span>
            <span className="shrink-0">State Code</span>
            <span className="min-w-[55px] flex-1 border-b border-dotted border-black px-2 pb-[1px] font-semibold">
              {invoice.clientStateCode || "\u00A0"}
            </span>
            <span className="shrink-0 text-[11px]">
              Tax is payable on Reverse Charge (Yes/No) : No
            </span>
          </div>
        </div>
      </div>

      {/* SINGLE CONTINUOUS TABLE — guarantees pixel-straight vertical lines from header through G.TOTAL */}
      <table className="w-full table-fixed border-collapse border-t border-black text-[11.5px]">
        <colgroup>
          <col style={{ width: "7%" }} />
          <col style={{ width: "41%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "14%" }} />
          <col style={{ width: "15%" }} />
          <col style={{ width: "6%" }} />
        </colgroup>
        <thead>
          <tr>
            <th
              rowSpan={2}
              className="border-r border-b border-black px-1 py-1.5 text-center text-[11px] font-bold"
            >
              Sr. No.
            </th>
            <th
              rowSpan={2}
              className="border-r border-b border-black px-2 py-1.5 text-center text-[11px] font-bold uppercase"
            >
              Product Description
            </th>
            <th
              rowSpan={2}
              className="border-r border-b border-black px-1 py-1.5 text-center text-[11px] font-bold"
            >
              Qty.
            </th>
            <th
              rowSpan={2}
              className="border-r border-b border-black px-1 py-1.5 text-center text-[11px] font-bold whitespace-nowrap"
            >
              HSN Code
            </th>
            <th
              rowSpan={2}
              className="border-r border-b border-black px-1 py-1.5 text-center text-[11px] font-bold"
            >
              Rate
            </th>
            {/* No horizontal line between Amount and Rs. / P., matching the bill photo */}
            <th
              colSpan={2}
              className="px-1 pt-1 pb-0 text-center text-[11px] font-bold leading-none"
            >
              Amount
            </th>
          </tr>
          <tr>
            <th className="border-r border-b border-black px-1 pt-0.5 pb-1 text-center text-[11px] font-bold leading-none">
              Rs.
            </th>
            <th className="border-b border-black px-1 pt-0.5 pb-1 text-center text-[11px] font-bold leading-none">
              P.
            </th>
          </tr>
        </thead>
        <tbody>
          {invoice.items.map((item, idx) => {
            const amt = splitRupeesPaise(item.taxableAmount);
            return (
              <tr key={item.id} className="align-top">
                <td className="border-r border-black px-1 py-1.5 text-center">
                  {idx + 1}
                </td>
                <td className="border-r border-black px-2 py-1.5">
                  <p className="font-semibold">{item.productName}</p>
                  {item.description && (
                    <p className="text-[10.5px] text-neutral-700">
                      {item.description}
                    </p>
                  )}
                </td>
                <td className="border-r border-black px-1 py-1.5 text-center whitespace-nowrap">
                  {formatQty(item.quantity)}
                  {item.unit ? (
                    <span className="ml-0.5 text-[10px]">{item.unit}</span>
                  ) : null}
                </td>
                <td className="border-r border-black px-1 py-1.5 text-center font-mono text-[10.5px]">
                  {item.hsnCode || ""}
                </td>
                <td className="border-r border-black px-2 py-1.5 text-right whitespace-nowrap">
                  {formatRate(item.unitPrice)}
                </td>
                <td className="border-r border-black px-2 py-1.5 text-right whitespace-nowrap">
                  {amt.rs}
                </td>
                <td className="px-1 py-1.5 text-center">{amt.p}</td>
              </tr>
            );
          })}

          {/* Tall blank ruled columns extending down to the summary section like the printed bill */}
          <tr className="h-[290px] print:h-[118mm]">
            <td className="border-r border-black">&nbsp;</td>
            <td className="border-r border-black">&nbsp;</td>
            <td className="border-r border-black">&nbsp;</td>
            <td className="border-r border-black">&nbsp;</td>
            <td className="border-r border-black">&nbsp;</td>
            <td className="border-r border-black">&nbsp;</td>
            <td>&nbsp;</td>
          </tr>

          {/* SUMMARY SECTION: Left (Bank Details + Rupees in words) | Right (Total, SGST, CGST, IGST, G.TOTAL) */}
          <tr className="border-t border-black">
            <td
              colSpan={4}
              rowSpan={3}
              className="border-r border-b border-black px-3 py-2 align-middle font-bold leading-relaxed"
            >
              {bankHeader && <p>{bankHeader}</p>}
              {invoice.businessBankAccountNumber && (
                <p>
                  Account No. :{" "}
                  <span className="font-mono">
                    {invoice.businessBankAccountNumber}
                  </span>
                </p>
              )}
              {invoice.businessBankIfsc && (
                <p>
                  IFSC Code :{" "}
                  <span className="font-mono">{invoice.businessBankIfsc}</span>
                </p>
              )}
              {invoice.businessUpiId && (
                <p>
                  UPI ID :{" "}
                  <span className="font-mono">{invoice.businessUpiId}</span>
                </p>
              )}
            </td>
            <td className="border-r border-b border-black px-2 py-1.5 text-right font-bold whitespace-nowrap">
              Total
            </td>
            <td className="border-r border-b border-black px-2 py-1.5 text-right font-bold whitespace-nowrap">
              {subtotal.rs}
            </td>
            <td className="border-b border-black px-1 py-1.5 text-center font-bold">
              {subtotal.p}
            </td>
          </tr>

          <tr>
            <td className="border-r border-b border-black px-1.5 py-1.5 text-right font-bold whitespace-nowrap">
              SGST@ {Number(invoice.sgstRate)} %
            </td>
            <td className="border-r border-b border-black px-2 py-1.5 text-right font-bold whitespace-nowrap">
              {sgst.rs}
            </td>
            <td className="border-b border-black px-1 py-1.5 text-center font-bold">
              {sgst.p}
            </td>
          </tr>

          <tr>
            <td className="border-r border-b border-black px-1.5 py-1.5 text-right font-bold whitespace-nowrap">
              CGST@ {Number(invoice.cgstRate)} %
            </td>
            <td className="border-r border-b border-black px-2 py-1.5 text-right font-bold whitespace-nowrap">
              {cgst.rs}
            </td>
            <td className="border-b border-black px-1 py-1.5 text-center font-bold">
              {cgst.p}
            </td>
          </tr>

          <tr>
            <td
              colSpan={4}
              rowSpan={2}
              className="border-r border-b border-black px-3 py-1.5 align-middle"
            >
              <div className="flex flex-wrap items-baseline gap-1">
                <span className="shrink-0 font-bold">Rupees in words</span>
                <span className="flex-1 border-b border-dotted border-black px-1 pb-[1px] font-semibold">
                  {invoice.amountInWords}
                </span>
              </div>
              <div className="mt-2 border-b border-dotted border-black">
                &nbsp;
              </div>
            </td>
            <td className="border-r border-b border-black px-1.5 py-1.5 text-right font-bold whitespace-nowrap">
              IGST@ — %
            </td>
            <td className="border-r border-b border-black px-2 py-1.5 text-right font-bold">
              &nbsp;
            </td>
            <td className="border-b border-black px-1 py-1.5 text-center font-bold">
              &nbsp;
            </td>
          </tr>

          <tr>
            <td className="border-r border-b border-black px-2 py-1.5 text-right text-xs font-extrabold whitespace-nowrap">
              G.TOTAL
            </td>
            <td className="border-r border-b border-black px-2 py-1.5 text-right text-xs font-extrabold whitespace-nowrap">
              {grandTotal.rs}
            </td>
            <td className="border-b border-black px-1 py-1.5 text-center text-xs font-extrabold">
              {grandTotal.p}
            </td>
          </tr>
        </tbody>
      </table>

      {/* FOOTER: Terms & Conditions (left) | For Firm & Auth. Signature (right) */}
      <div className="flex items-stretch justify-between gap-4 px-3.5 py-2.5 text-[11px]">
        <div className="max-w-[58%] space-y-0.5">
          <p className="font-bold">Terms &amp; Conditions :</p>
          <p className="whitespace-pre-line font-semibold leading-snug">
            {invoice.businessTerms || DEFAULT_TERMS}
          </p>
          {invoice.notes && (
            <p className="pt-1 font-medium">Note: {invoice.notes}</p>
          )}
          {invoice.status === "CANCELLED" && invoice.cancellationReason && (
            <p className="pt-1 font-bold text-red-700">
              Cancelled: {invoice.cancellationReason}
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-col justify-between text-right">
          <p className="text-xs font-extrabold uppercase">
            For {invoice.businessLegalName}
          </p>
          <p className="mt-14 font-bold">
            {invoice.businessSignatoryLabel || "Auth. Signature"}
          </p>
        </div>
      </div>
    </div>
  );
}
