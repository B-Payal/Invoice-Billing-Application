import type { Invoice, InvoiceItem } from "@prisma/client";
import PDFDocument from "pdfkit";

type InvoiceWithItems = Invoice & { items: InvoiceItem[] };

function splitRupeesPaise(value: { toString(): string }): {
  rs: string;
  p: string;
} {
  const num = Number(value.toString());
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

function formatRate(value: { toString(): string }): string {
  const { rs, p } = splitRupeesPaise(value);
  return `${rs}.${p}`;
}

function formatQty(value: { toString(): string }): string {
  return Number(value.toString()).toFixed(3).replace(/\.?0+$/, "");
}

function formatDate(date: Date): string {
  const d = String(date.getUTCDate()).padStart(2, "0");
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const y = date.getUTCFullYear();
  return `${d}/${m}/${y}`;
}

function drawDottedLine(
  doc: PDFKit.PDFDocument,
  x1: number,
  x2: number,
  y: number
) {
  doc
    .save()
    .strokeColor("#000000")
    .lineWidth(0.6)
    .dash(1, { space: 2 })
    .moveTo(x1, y)
    .lineTo(x2, y)
    .stroke()
    .undash()
    .restore();
}

export async function generateInvoicePdfBuffer(
  invoice: InvoiceWithItems
): Promise<Buffer> {
  if (invoice.billingMode === "WITHOUT_GST") {
    return generateNormalReceiptPdfBuffer(invoice);
  }
  return generateGstInvoicePdfBuffer(invoice);
}

async function generateNormalReceiptPdfBuffer(
  invoice: InvoiceWithItems
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 28,
      info: {
        Title: `Receipt ${invoice.invoiceNumber ?? invoice.id}`,
        Author: "AHLAWAT COOLER FACTORY",
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const top = doc.page.margins.top;
    const totalWidth =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const right = left + totalWidth;
    const bottom = doc.page.height - doc.page.margins.bottom;

    // Exact same bordered bill-book proportions as GST Tax Invoice (without HSN column)
    const colSr = Math.round(totalWidth * 0.07);
    const colQty = Math.round(totalWidth * 0.09);
    const colRate = Math.round(totalWidth * 0.14);
    const colRs = Math.round(totalWidth * 0.15);
    const colP = Math.round(totalWidth * 0.06);
    const colDesc = totalWidth - (colSr + colQty + colRate + colRs + colP);

    const xSr = left;
    const xDesc = xSr + colSr;
    const xQty = xDesc + colDesc;
    const xRate = xQty + colQty;
    const xRs = xRate + colRate;
    const xP = xRs + colRs;

    // Outer thick black frame
    doc.strokeColor("#000000").lineWidth(1.2);
    doc.rect(left, top, totalWidth, bottom - top).stroke();

    // Subtle status watermark when not finalized
    if (invoice.status !== "FINALIZED") {
      doc.save();
      doc
        .font("Helvetica-Bold")
        .fontSize(52)
        .fillColor(invoice.status === "CANCELLED" ? "#fecaca" : "#fde68a")
        .opacity(0.4)
        .rotate(-30, { origin: [doc.page.width / 2, doc.page.height / 2] })
        .text(
          invoice.status === "CANCELLED" ? "CANCELLED" : "DRAFT",
          doc.page.width / 2 - 170,
          doc.page.height / 2 - 26,
          { width: 340, align: "center" }
        );
      doc.restore();
    }

    let y = top + 8;

    // Top Header Bar: Cash Memo / Receipt (center) | M. Phone (right) — no GSTIN
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(9.5);
    doc.text("Cash Memo / Receipt", left, y, {
      width: totalWidth,
      align: "center",
    });
    if (invoice.businessPhone) {
      doc.fontSize(8.5).text(`M. ${invoice.businessPhone}`, right - 180, y, {
        width: 170,
        align: "right",
      });
    }
    y += 17;

    // Centered Bold Uppercase Name & Address
    doc.font("Helvetica-Bold").fontSize(21).fillColor("#000000");
    doc.text("AHLAWAT COOLER FACTORY", left + 16, y, {
      width: totalWidth - 32,
      align: "center",
    });
    y += doc.heightOfString("AHLAWAT COOLER FACTORY", {
      width: totalWidth - 32,
      align: "center",
    });
    y += 2;

    if (invoice.businessAddress) {
      doc.font("Helvetica-Bold").fontSize(8.5);
      doc.text(invoice.businessAddress, left + 28, y, {
        width: totalWidth - 56,
        align: "center",
      });
      y += doc.heightOfString(invoice.businessAddress, {
        width: totalWidth - 56,
        align: "center",
      });
    }
    y += 9;

    // Receipt No. & Dated row
    doc.font("Helvetica").fontSize(9.5).fillColor("#000000");
    doc.text("Receipt No.", left + 10, y);
    doc.font("Helvetica-Bold").fontSize(11);
    doc.text(invoice.invoiceNumber ?? "DRAFT", left + 66, y - 1);

    const dateLabelX = right - 165;
    doc.font("Helvetica").fontSize(9.5);
    doc.text("Dated", dateLabelX, y);
    doc
      .font("Helvetica-Bold")
      .text(formatDate(invoice.invoiceDate), dateLabelX + 32, y, {
        width: right - dateLabelX - 42,
        align: "center",
      });
    drawDottedLine(doc, dateLabelX + 30, right - 10, y + 11);
    y += 19;

    // Recipient / Customer Block (matching GST dotted lines)
    doc.font("Helvetica").fontSize(8.5);
    doc.text("Full Name & Address of Recipient", left + 10, y);
    doc.font("Helvetica-Bold").text(invoice.clientName || "", left + 152, y, {
      width: right - (left + 162),
      lineBreak: false,
      ellipsis: true,
    });
    drawDottedLine(doc, left + 148, right - 10, y + 10);
    y += 17;

    const phoneLabelX = left + totalWidth * 0.56;
    doc.font("Helvetica").fontSize(8.5);
    if (invoice.clientAddress) {
      doc.text(invoice.clientAddress, left + 10, y, {
        width: phoneLabelX - left - 18,
        lineBreak: false,
        ellipsis: true,
      });
    }
    drawDottedLine(doc, left + 10, phoneLabelX - 6, y + 10);

    doc.text("Contact No.", phoneLabelX, y);
    doc
      .font("Helvetica-Bold")
      .text(invoice.clientPhone ?? "", phoneLabelX + 52, y, {
        width: right - phoneLabelX - 62,
      });
    drawDottedLine(doc, phoneLabelX + 48, right - 10, y + 10);
    y += 17;

    doc.font("Helvetica").fontSize(8.5);
    doc.text("Address of Delivery", left + 10, y);
    if (invoice.clientAddress) {
      doc.text(invoice.clientAddress, left + 96, y, {
        width: right - (left + 106),
        lineBreak: false,
        ellipsis: true,
      });
    }
    drawDottedLine(doc, left + 92, right - 10, y + 10);
    y += 17;

    // Footer geometry pinned to bottom of A4 sheet
    const showDiscount =
      invoice.hasDiscount && Number(invoice.discountAmount.toString()) > 0;
    const showExtrasRow = invoice.includeWarranty || showDiscount;
    const extrasHeight = showExtrasRow ? 26 : 0;
    const bankBoxHeight = 62;
    const wordsBoxHeight = 42;
    const summaryHeight = bankBoxHeight + wordsBoxHeight;
    const termsHeight = 82;
    const footerTop = bottom - termsHeight;
    const extrasTop = footerTop - extrasHeight;
    const summaryBottom = extrasTop;
    const tableBottom = summaryBottom - summaryHeight;
    const tableHeaderHeight = 30;

    // Table Header Rules
    doc.strokeColor("#000000").lineWidth(0.9);
    doc.moveTo(left, y).lineTo(right, y).stroke();
    doc
      .moveTo(left, y + tableHeaderHeight)
      .lineTo(right, y + tableHeaderHeight)
      .stroke();

    // Continuous vertical column dividers straight through the summary box
    [xDesc, xQty, xRate, xRs].forEach((x) => {
      const stopY = x === xRate || x === xRs ? summaryBottom : tableBottom;
      doc.moveTo(x, y).lineTo(x, stopY).stroke();
    });
    doc.moveTo(xP, y + 15).lineTo(xP, summaryBottom).stroke();

    // Header labels
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
    doc.text("Sr. No.", xSr, y + 10, { width: colSr, align: "center" });
    doc.text("PRODUCT DESCRIPTION", xDesc, y + 10, {
      width: colDesc,
      align: "center",
    });
    doc.text("Qty.", xQty, y + 10, { width: colQty, align: "center" });
    doc.text("Rate", xRate, y + 10, { width: colRate, align: "center" });
    doc.text("Amount", xRs, y + 3, { width: colRs + colP, align: "center" });
    doc.fontSize(8);
    doc.text("Rs.", xRs, y + 16, { width: colRs, align: "center" });
    doc.text("P.", xP, y + 16, { width: colP, align: "center" });

    // Item Rows
    let rowY = y + tableHeaderHeight + 6;
    invoice.items.forEach((item, idx) => {
      const descContent = item.description
        ? `${item.productName}\n${item.description}`
        : item.productName;
      doc.font("Helvetica").fontSize(8.5);
      const h = Math.max(
        18,
        doc.heightOfString(descContent, { width: colDesc - 10 }) + 6
      );

      if (rowY + h > tableBottom - 4) {
        return;
      }

      const amt = splitRupeesPaise(item.totalAmount);

      doc.fillColor("#000000").font("Helvetica").fontSize(8.5);
      doc.text(String(idx + 1), xSr + 2, rowY, {
        width: colSr - 4,
        align: "center",
      });
      doc.font("Helvetica-Bold").text(item.productName, xDesc + 5, rowY, {
        width: colDesc - 10,
      });
      if (item.description) {
        doc.font("Helvetica").fontSize(7.5).fillColor("#333333");
        doc.text(item.description, xDesc + 5, rowY + 11, {
          width: colDesc - 10,
        });
      }
      doc.fillColor("#000000").font("Helvetica").fontSize(8.5);
      doc.text(`${formatQty(item.quantity)} ${item.unit}`, xQty + 1, rowY, {
        width: colQty - 2,
        align: "center",
      });
      doc.text(formatRate(item.unitPrice), xRate + 2, rowY, {
        width: colRate - 6,
        align: "right",
      });
      doc.text(amt.rs, xRs + 2, rowY, {
        width: colRs - 6,
        align: "right",
      });
      doc.text(amt.p, xP + 1, rowY, {
        width: colP - 4,
        align: "center",
      });

      rowY += h;
    });

    // Summary Section Top Rule
    const summaryTop = tableBottom;
    doc.strokeColor("#000000").lineWidth(0.9);
    doc.moveTo(left, summaryTop).lineTo(right, summaryTop).stroke();

    // Horizontal divider between Bank Details (upper left) and Rupees in words (lower left)
    const wordsRowY = summaryTop + bankBoxHeight;
    const grandTotalHeight = wordsBoxHeight;
    const upperRowH = showDiscount
      ? Math.round(bankBoxHeight / 2)
      : bankBoxHeight;
    doc.moveTo(left, wordsRowY).lineTo(xRate, wordsRowY).stroke();

    // Left Upper Box: Bank details only (never overlaps Rupees in words or Warranty)
    let leftY = summaryTop + 10;
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8);
    const bankHeader = [invoice.businessBankName, invoice.businessBankBranch]
      .filter(Boolean)
      .join(", ");
    if (bankHeader) {
      doc.text(bankHeader, left + 10, leftY, { width: xRate - left - 18 });
      leftY += 13;
    }
    if (invoice.businessBankAccountNumber) {
      doc.text(
        `Account No. : ${invoice.businessBankAccountNumber}`,
        left + 10,
        leftY,
        { width: xRate - left - 18 }
      );
      leftY += 12;
    }
    if (invoice.businessBankIfsc) {
      doc.text(`IFSC Code : ${invoice.businessBankIfsc}`, left + 10, leftY, {
        width: xRate - left - 18,
      });
      leftY += 12;
    }
    if (invoice.businessUpiId) {
      doc.text(`UPI ID : ${invoice.businessUpiId}`, left + 10, leftY, {
        width: xRate - left - 18,
      });
    }

    // Left Lower Box: Rupees in words
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#000000");
    doc.text("Rupees in words", left + 10, wordsRowY + 6);
    doc.font("Helvetica-Bold").fontSize(8.2);
    doc.text(invoice.amountInWords, left + 86, wordsRowY + 6, {
      width: xRate - left - 96,
      lineGap: 3,
    });
    drawDottedLine(doc, left + 84, xRate - 8, wordsRowY + 17);
    drawDottedLine(doc, left + 10, xRate - 8, wordsRowY + 32);

    // Right Totals Rows: Total, optional Discount, G.TOTAL
    const subtotalAmt = splitRupeesPaise(invoice.subtotal);
    const discAmt = splitRupeesPaise(invoice.discountAmount);
    const totalAmt = splitRupeesPaise(invoice.totalAmount);

    const rows: Array<{
      label: string;
      rs: string;
      p: string;
      bold?: boolean;
      h: number;
    }> = [
      { label: "Total", rs: subtotalAmt.rs, p: subtotalAmt.p, h: upperRowH },
    ];

    if (showDiscount) {
      rows.push({
        label: invoice.discountLabel
          ? `Disc. (${invoice.discountLabel})`
          : "Discount",
        rs: `- ${discAmt.rs}`,
        p: discAmt.p,
        h: bankBoxHeight - upperRowH,
      });
    }

    rows.push({
      label: "G.TOTAL",
      rs: totalAmt.rs,
      p: totalAmt.p,
      bold: true,
      h: grandTotalHeight,
    });

    let ry = summaryTop;
    rows.forEach((row, i) => {
      if (i > 0) {
        doc.moveTo(xRate, ry).lineTo(right, ry).stroke();
      }
      const textY = ry + Math.round((row.h - 9) / 2);
      doc
        .fillColor("#000000")
        .font("Helvetica-Bold")
        .fontSize(row.bold ? 9.5 : 8);
      doc.text(row.label, xRate + 2, textY, {
        width: colRate - 6,
        align: "right",
        lineBreak: false,
        ellipsis: true,
      });
      doc.fontSize(row.bold ? 9.5 : 8.5);
      doc.text(row.rs, xRs + 2, textY, {
        width: colRs - 6,
        align: "right",
      });
      doc.text(row.p, xP + 1, textY, {
        width: colP - 4,
        align: "center",
      });
      ry += row.h;
    });

    // Dedicated Warranty & Discount row below Account Details / G.TOTAL (ONLY if selected)
    if (showExtrasRow) {
      doc.strokeColor("#000000").lineWidth(0.9);
      doc.moveTo(left, extrasTop).lineTo(right, extrasTop).stroke();
      const textY = extrasTop + 8;

      if (invoice.includeWarranty && showDiscount) {
        const splitX = left + Math.round(totalWidth * 0.55);
        doc.moveTo(splitX, extrasTop).lineTo(splitX, footerTop).stroke();
        doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
        doc.text(
          `Warranty: ${invoice.warrantyText || "Pump + Motor - 2 Years"}`,
          left + 10,
          textY,
          { width: splitX - left - 18, lineBreak: false, ellipsis: true }
        );
        const discText = `Discount: Rs. ${discAmt.rs}.${discAmt.p}${
          invoice.discountLabel ? ` (${invoice.discountLabel})` : ""
        }`;
        doc.text(discText, splitX + 10, textY, {
          width: right - splitX - 18,
          lineBreak: false,
          ellipsis: true,
        });
      } else if (invoice.includeWarranty) {
        doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
        doc.text(
          `Warranty: ${invoice.warrantyText || "Pump + Motor - 2 Years"}`,
          left + 10,
          textY,
          { width: totalWidth - 20, lineBreak: false, ellipsis: true }
        );
      } else if (showDiscount) {
        const discText = `Discount: Rs. ${discAmt.rs}.${discAmt.p}${
          invoice.discountLabel ? ` (${invoice.discountLabel})` : ""
        }`;
        doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
        doc.text(discText, left + 10, textY, {
          width: totalWidth - 20,
          lineBreak: false,
          ellipsis: true,
        });
      }
    }

    // Bottom Footer: Terms & Conditions (left) | For Firm & Auth. Signature (right)
    doc.moveTo(left, footerTop).lineTo(right, footerTop).stroke();

    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8);
    doc.text("Terms & Conditions :", left + 10, footerTop + 8);
    doc.font("Helvetica-Bold").fontSize(7.5);
    const defaultTerms =
      "1. Goods once sold will not be taken back.\n2. All Subject to local Jurisdiction.\nE.& O.E.";
    const termsText = [
      invoice.businessTerms || defaultTerms,
      invoice.notes ? `Note: ${invoice.notes}` : null,
      invoice.status === "CANCELLED" && invoice.cancellationReason
        ? `Cancelled: ${invoice.cancellationReason}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
    doc.text(termsText, left + 10, footerTop + 20, {
      width: totalWidth * 0.56,
      lineGap: 1.5,
    });

    doc.font("Helvetica-Bold").fontSize(9.5);
    doc.text("For AHLAWAT COOLER FACTORY", right - 230, footerTop + 8, {
      width: 220,
      align: "right",
    });
    doc.font("Helvetica-Bold").fontSize(8.5);
    doc.text(
      invoice.businessSignatoryLabel || "Auth. Signature",
      right - 180,
      bottom - 18,
      { width: 170, align: "right" }
    );

    doc.end();
  });
}

async function generateGstInvoicePdfBuffer(
  invoice: InvoiceWithItems
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 28,
      info: {
        Title: `Tax Invoice ${invoice.invoiceNumber ?? invoice.id}`,
        Author: invoice.businessLegalName,
      },
    });

    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const top = doc.page.margins.top;
    const totalWidth =
      doc.page.width - doc.page.margins.left - doc.page.margins.right;
    const right = left + totalWidth;
    const bottom = doc.page.height - doc.page.margins.bottom;

    // Exact column proportions matching the bill book photo & HTML preview:
    // Sr(7%) | Desc(41%) | Qty(7%) | HSN(10%) | Rate(14%) | Rs.(15%) | P.(6%)
    const colSr = Math.round(totalWidth * 0.07);
    const colQty = Math.round(totalWidth * 0.07);
    const colHsn = Math.round(totalWidth * 0.1);
    const colRate = Math.round(totalWidth * 0.14);
    const colRs = Math.round(totalWidth * 0.15);
    const colP = Math.round(totalWidth * 0.06);
    const colDesc =
      totalWidth - (colSr + colQty + colHsn + colRate + colRs + colP);

    const xSr = left;
    const xDesc = xSr + colSr;
    const xQty = xDesc + colDesc;
    const xHsn = xQty + colQty;
    const xRate = xHsn + colHsn;
    const xRs = xRate + colRate;
    const xP = xRs + colRs;

    // Outer thick black frame
    doc.strokeColor("#000000").lineWidth(1.2);
    doc.rect(left, top, totalWidth, bottom - top).stroke();

    // Subtle status watermark when not finalized
    if (invoice.status !== "FINALIZED") {
      doc.save();
      doc
        .font("Helvetica-Bold")
        .fontSize(52)
        .fillColor(invoice.status === "CANCELLED" ? "#fecaca" : "#fde68a")
        .opacity(0.4)
        .rotate(-30, { origin: [doc.page.width / 2, doc.page.height / 2] })
        .text(
          invoice.status === "CANCELLED" ? "CANCELLED" : "DRAFT",
          doc.page.width / 2 - 170,
          doc.page.height / 2 - 26,
          { width: 340, align: "center" }
        );
      doc.restore();
    }

    let y = top + 8;

    // Top Header Bar: GSTIN (left, no colon) | Tax Invoice (center) | M. Phone (right)
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
    doc.text(`GSTIN  ${invoice.businessGstin}`, left + 10, y, {
      width: totalWidth * 0.38,
    });
    doc.fontSize(9.5).text("Tax Invoice", left, y, {
      width: totalWidth,
      align: "center",
    });
    if (invoice.businessPhone) {
      doc.fontSize(8.5).text(`M. ${invoice.businessPhone}`, right - 180, y, {
        width: 170,
        align: "right",
      });
    }
    y += 17;

    // Centered Bold Uppercase Firm Name & Address
    doc.font("Helvetica-Bold").fontSize(21).fillColor("#000000");
    doc.text(invoice.businessLegalName.toUpperCase(), left + 16, y, {
      width: totalWidth - 32,
      align: "center",
    });
    y += doc.heightOfString(invoice.businessLegalName.toUpperCase(), {
      width: totalWidth - 32,
      align: "center",
    });
    y += 2;

    const addressLine = [
      invoice.businessAddress
    ]
      .filter(Boolean)
      .join(", ");
    doc.font("Helvetica-Bold").fontSize(8.5);
    doc.text(addressLine, left + 28, y, {
      width: totalWidth - 56,
      align: "center",
    });
    y += doc.heightOfString(addressLine, {
      width: totalWidth - 56,
      align: "center",
    });
    y += 9;

    // Invoice No. & Dated row
    doc.font("Helvetica").fontSize(9.5).fillColor("#000000");
    doc.text("Invoice No.", left + 10, y);
    doc.font("Helvetica-Bold").fontSize(11);
    doc.text(invoice.invoiceNumber ?? "DRAFT", left + 66, y - 1);

    const dateLabelX = right - 165;
    doc.font("Helvetica").fontSize(9.5);
    doc.text("Dated", dateLabelX, y);
    doc
      .font("Helvetica-Bold")
      .text(formatDate(invoice.invoiceDate), dateLabelX + 32, y, {
        width: right - dateLabelX - 42,
        align: "center",
      });
    drawDottedLine(doc, dateLabelX + 30, right - 10, y + 11);
    y += 19;

    // Recipient / Customer Block (exact 4 dotted rows)
    doc.font("Helvetica").fontSize(8.5);
    const recipientText = [
      invoice.clientName,
      invoice.clientPhone ? `Ph: ${invoice.clientPhone}` : null,
    ]
      .filter(Boolean)
      .join("   ");
    doc.text("Full Name & Address of Recipient", left + 10, y);
    doc.font("Helvetica-Bold").text(recipientText || "", left + 152, y, {
      width: right - (left + 162),
      lineBreak: false,
      ellipsis: true,
    });
    drawDottedLine(doc, left + 148, right - 10, y + 10);
    y += 17;

    // Line 2: Address continuation (left) + GSTIN (right)
    const gstinLabelX = left + totalWidth * 0.56;
    doc.font("Helvetica").fontSize(8.5);
    if (invoice.clientAddress) {
      doc.text(invoice.clientAddress, left + 10, y, {
        width: gstinLabelX - left - 18,
        lineBreak: false,
        ellipsis: true,
      });
    }
    drawDottedLine(doc, left + 10, gstinLabelX - 6, y + 10);

    doc.text("GSTIN", gstinLabelX, y);
    doc
      .font("Helvetica-Bold")
      .text(invoice.clientGstin ?? "", gstinLabelX + 34, y, {
        width: right - gstinLabelX - 44,
      });
    drawDottedLine(doc, gstinLabelX + 30, right - 10, y + 10);
    y += 17;

    // Line 3: Address of Delivery
    doc.font("Helvetica").fontSize(8.5);
    doc.text("Address of Delivery", left + 10, y);
    if (invoice.clientAddress) {
      doc.text(invoice.clientAddress, left + 96, y, {
        width: right - (left + 106),
        lineBreak: false,
        ellipsis: true,
      });
    }
    drawDottedLine(doc, left + 92, right - 10, y + 10);
    y += 17;

    // Line 4: State Code + Reverse Charge
    const rcText = "Tax is payable on Reverse Charge (Yes/No) : No";
    const stateLabelX = left + totalWidth * 0.23;
    drawDottedLine(doc, left + 10, stateLabelX - 8, y + 10);
    doc.text("State Code", stateLabelX, y);
    doc
      .font("Helvetica-Bold")
      .text(invoice.clientStateCode ?? "", stateLabelX + 52, y);
    drawDottedLine(doc, stateLabelX + 48, right - 216, y + 10);
    doc.font("Helvetica").text(rcText, right - 210, y, {
      width: 200,
      align: "right",
    });
    y += 17;

    // Footer geometry pinned to bottom of A4 sheet
    const termsHeight = 82;
    const summaryHeight = 105; // 5 rows x 21pt (Total, SGST, CGST, IGST, G.TOTAL)
    const tableBottom = bottom - termsHeight - summaryHeight;
    const tableHeaderHeight = 30;

    // Table Header Rules
    doc.strokeColor("#000000").lineWidth(0.9);
    doc.moveTo(left, y).lineTo(right, y).stroke();
    doc
      .moveTo(left, y + tableHeaderHeight)
      .lineTo(right, y + tableHeaderHeight)
      .stroke();

    // Continuous vertical column dividers straight through the summary box to footerTop!
    const summaryBottom = tableBottom + summaryHeight;
    [xDesc, xQty, xHsn, xRate, xRs].forEach((x) => {
      const stopY =
        x === xRate || x === xRs ? summaryBottom : tableBottom;
      doc.moveTo(x, y).lineTo(x, stopY).stroke();
    });
    // Paise divider starts right below "Amount" label (NO horizontal line under Amount!)
    doc.moveTo(xP, y + 15).lineTo(xP, summaryBottom).stroke();

    // Header labels
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
    doc.text("Sr. No.", xSr, y + 10, { width: colSr, align: "center" });
    doc.text("PRODUCT DESCRIPTION", xDesc, y + 10, {
      width: colDesc,
      align: "center",
    });
    doc.text("Qty.", xQty, y + 10, { width: colQty, align: "center" });
    doc.text("HSN Code", xHsn, y + 10, { width: colHsn, align: "center" });
    doc.text("Rate", xRate, y + 10, { width: colRate, align: "center" });
    doc.text("Amount", xRs, y + 3, { width: colRs + colP, align: "center" });
    doc.fontSize(8);
    doc.text("Rs.", xRs, y + 16, { width: colRs, align: "center" });
    doc.text("P.", xP, y + 16, { width: colP, align: "center" });

    // Item Rows inside the ruled table body
    let rowY = y + tableHeaderHeight + 6;
    invoice.items.forEach((item, idx) => {
      const descContent = item.description
        ? `${item.productName}\n${item.description}`
        : item.productName;
      doc.font("Helvetica").fontSize(8.5);
      const h = Math.max(
        18,
        doc.heightOfString(descContent, { width: colDesc - 10 }) + 6
      );

      if (rowY + h > tableBottom - 4) {
        return;
      }

      const amt = splitRupeesPaise(item.taxableAmount);

      doc.fillColor("#000000").font("Helvetica").fontSize(8.5);
      doc.text(String(idx + 1), xSr + 2, rowY, {
        width: colSr - 4,
        align: "center",
      });
      doc.font("Helvetica-Bold").text(item.productName, xDesc + 5, rowY, {
        width: colDesc - 10,
      });
      if (item.description) {
        doc.font("Helvetica").fontSize(7.5).fillColor("#333333");
        doc.text(item.description, xDesc + 5, rowY + 11, {
          width: colDesc - 10,
        });
      }
      doc.fillColor("#000000").font("Helvetica").fontSize(8.5);
      doc.text(`${formatQty(item.quantity)} ${item.unit}`, xQty + 1, rowY, {
        width: colQty - 2,
        align: "center",
      });
      doc.text(item.hsnCode || "", xHsn + 2, rowY, {
        width: colHsn - 4,
        align: "center",
      });
      doc.text(formatRate(item.unitPrice), xRate + 2, rowY, {
        width: colRate - 6,
        align: "right",
      });
      doc.text(amt.rs, xRs + 2, rowY, {
        width: colRs - 6,
        align: "right",
      });
      doc.text(amt.p, xP + 1, rowY, {
        width: colP - 4,
        align: "center",
      });

      rowY += h;
    });

    // Summary Section Top Rule
    const summaryTop = tableBottom;
    doc.strokeColor("#000000").lineWidth(0.9);
    doc.moveTo(left, summaryTop).lineTo(right, summaryTop).stroke();

    // Horizontal divider between Bank Details (upper left, 3 rows) and Rupees in words (lower left, 2 rows)
    const wordsRowY = summaryTop + 63;
    doc.moveTo(left, wordsRowY).lineTo(xRate, wordsRowY).stroke();

    // Left Upper Box: Bank Details
    let bankY = summaryTop + 10;
    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8.5);
    const bankHeader = [invoice.businessBankName, invoice.businessBankBranch]
      .filter(Boolean)
      .join(", ");
    if (bankHeader) {
      doc.text(bankHeader, left + 10, bankY, { width: xRate - left - 18 });
      bankY += 14;
    }
    if (invoice.businessBankAccountNumber) {
      doc.text(
        `Account No. : ${invoice.businessBankAccountNumber}`,
        left + 10,
        bankY,
        { width: xRate - left - 18 }
      );
      bankY += 13;
    }
    if (invoice.businessBankIfsc) {
      doc.text(`IFSC Code : ${invoice.businessBankIfsc}`, left + 10, bankY, {
        width: xRate - left - 18,
      });
      bankY += 13;
    }
    if (invoice.businessUpiId) {
      doc.text(`UPI ID : ${invoice.businessUpiId}`, left + 10, bankY, {
        width: xRate - left - 18,
      });
    }

    // Left Lower Box: Rupees in words
    doc.font("Helvetica-Bold").fontSize(8.5).fillColor("#000000");
    doc.text("Rupees in words", left + 10, wordsRowY + 6);
    doc.font("Helvetica-Bold").fontSize(8.2);
    doc.text(invoice.amountInWords, left + 86, wordsRowY + 6, {
      width: xRate - left - 96,
      lineGap: 3,
    });
    drawDottedLine(doc, left + 84, xRate - 8, wordsRowY + 17);
    drawDottedLine(doc, left + 10, xRate - 8, wordsRowY + 32);

    // Right Totals Rows — EXACT bill order: Total, SGST@, CGST@, IGST@, G.TOTAL
    const subtotalAmt = splitRupeesPaise(invoice.subtotal);
    const sgstAmt = splitRupeesPaise(invoice.totalSgst);
    const cgstAmt = splitRupeesPaise(invoice.totalCgst);
    const totalAmt = splitRupeesPaise(invoice.totalAmount);
    const sgstPct = Number(invoice.sgstRate.toString());
    const cgstPct = Number(invoice.cgstRate.toString());

    const totalsRows: Array<{
      label: string;
      rs: string;
      p: string;
      bold?: boolean;
    }> = [
      { label: "Total", rs: subtotalAmt.rs, p: subtotalAmt.p },
      { label: `SGST@ ${sgstPct} %`, rs: sgstAmt.rs, p: sgstAmt.p },
      { label: `CGST@ ${cgstPct} %`, rs: cgstAmt.rs, p: cgstAmt.p },
      { label: "IGST@ — %", rs: "", p: "" },
      { label: "G.TOTAL", rs: totalAmt.rs, p: totalAmt.p, bold: true },
    ];

    const tRowH = 21;
    totalsRows.forEach((row, i) => {
      const ry = summaryTop + i * tRowH;
      if (i > 0) {
        doc.moveTo(xRate, ry).lineTo(right, ry).stroke();
      }
      doc
        .fillColor("#000000")
        .font("Helvetica-Bold")
        .fontSize(row.bold ? 9.5 : 8.5);
      doc.text(row.label, xRate + 2, ry + 6, {
        width: colRate - 6,
        align: "right",
      });
      if (row.rs !== "") {
        doc.text(row.rs, xRs + 2, ry + 6, {
          width: colRs - 6,
          align: "right",
        });
      }
      if (row.p !== "") {
        doc.text(row.p, xP + 1, ry + 6, {
          width: colP - 4,
          align: "center",
        });
      }
    });

    // Bottom Footer: Terms & Conditions (left) | For Firm & Auth. Signature (right)
    const footerTop = summaryBottom;
    doc.moveTo(left, footerTop).lineTo(right, footerTop).stroke();

    doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8);
    doc.text("Terms & Conditions :", left + 10, footerTop + 8);
    doc.font("Helvetica-Bold").fontSize(7.5);
    const defaultTerms =
      "1. Goods once sold will not be taken back.\n2. All Subject to local Jurisdiction.\nE.& O.E.";
    const termsText = [
      invoice.businessTerms || defaultTerms,
      invoice.notes ? `Note: ${invoice.notes}` : null,
      invoice.status === "CANCELLED" && invoice.cancellationReason
        ? `Cancelled: ${invoice.cancellationReason}`
        : null,
    ]
      .filter(Boolean)
      .join("\n");
    doc.text(termsText, left + 10, footerTop + 20, {
      width: totalWidth * 0.56,
      lineGap: 1.5,
    });

    doc.font("Helvetica-Bold").fontSize(9.5);
    doc.text(
      `For ${invoice.businessLegalName.toUpperCase()}`,
      right - 230,
      footerTop + 8,
      { width: 220, align: "right" }
    );
    doc.font("Helvetica-Bold").fontSize(8.5);
    doc.text(
      invoice.businessSignatoryLabel || "Auth. Signature",
      right - 180,
      bottom - 18,
      { width: 170, align: "right" }
    );

    doc.end();
  });
}
