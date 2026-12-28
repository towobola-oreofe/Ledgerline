import { jsPDF } from 'jspdf';
import { ACCENT_THEMES, type InvoiceDraft } from '../types/invoice';
import {
  computeInvoiceTotals,
  formatCurrencyPdf,
  formatReadableDate,
} from './invoiceMath';

function safeFilename(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9\-_]+/g, '-').replace(/^-+|-+$/g, '');
  return cleaned || 'invoice';
}

export function exportInvoiceToPdf(invoice: InvoiceDraft, logoDataUrl = ''): void {
  const format = invoice.paperSize === 'a4' ? 'a4' : 'letter';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const accent = ACCENT_THEMES[invoice.accentTheme] || ACCENT_THEMES.ink;
  const totals = computeInvoiceTotals(
    invoice.items,
    invoice.discountType,
    invoice.discountValue,
    invoice.taxRate
  );

  // Thin editorial top accent strip
  doc.setFillColor(...accent.rgb);
  doc.rect(0, 0, pageWidth, 3, 'F');

  let y = 18;

  // Header left: Brand / From Name + INVOICE label
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(15, 23, 42);
  doc.text('INVOICE', marginX, y);

  // Status label beneath title (explicit text, never color-only)
  const statusLabel =
    invoice.status === 'paid'
      ? `Status: Paid${invoice.paidAt ? ` (${formatReadableDate(invoice.paidAt)})` : ''}`
      : invoice.status === 'sent'
        ? 'Status: Sent'
        : 'Status: Draft';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  if (invoice.status === 'paid') {
    doc.setTextColor(21, 128, 61);
  } else if (invoice.status === 'sent') {
    doc.setTextColor(180, 83, 9);
  } else {
    doc.setTextColor(71, 85, 105);
  }
  doc.text(statusLabel, marginX, y + 6);

  // Header right: Optional business logo + Sender block
  const rightColX = pageWidth - marginX;
  let senderStartY = y - 1;
  if (logoDataUrl && /^data:image\/(png|jpeg);base64,/.test(logoDataUrl)) {
    try {
      const props = doc.getImageProperties(logoDataUrl);
      const maxW = 36;
      const maxH = 14;
      const ratio = Math.min(maxW / props.width, maxH / props.height);
      const drawW = Math.max(4, props.width * ratio);
      const drawH = Math.max(4, props.height * ratio);
      const imgFormat = logoDataUrl.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
      doc.addImage(logoDataUrl, imgFormat, rightColX - drawW, y - 6, drawW, drawH);
      senderStartY = y - 6 + drawH + 5;
    } catch {
      // Skip logo gracefully if image decoding fails
    }
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  const senderTitle = invoice.fromName.trim() || 'Your Business';
  doc.text(senderTitle, rightColX, senderStartY, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  let fromY = senderStartY + 5;
  if (invoice.fromEmail.trim()) {
    doc.text(invoice.fromEmail.trim(), rightColX, fromY, { align: 'right' });
    fromY += 4.2;
  }
  if (invoice.fromAddress.trim()) {
    const addrLines = doc.splitTextToSize(invoice.fromAddress.trim(), 76);
    doc.text(addrLines, rightColX, fromY, { align: 'right' });
    fromY += addrLines.length * 4.2;
  }
  if (invoice.fromTaxId.trim()) {
    doc.text(`Tax ID: ${invoice.fromTaxId.trim()}`, rightColX, fromY, { align: 'right' });
    fromY += 4.2;
  }

  y = Math.max(y + 18, fromY + 6);

  // Hairline divider
  doc.setDrawColor(226, 230, 236);
  doc.setLineWidth(0.3);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 9;

  // Bill To (left) and Invoice Meta Grid (right)
  const billStartY = y;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('BILL TO', marginX, y);

  let billY = y + 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text(invoice.clientName.trim() || 'Client Name', marginX, billY);
  billY += 4.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  if (invoice.clientCompany.trim()) {
    doc.text(invoice.clientCompany.trim(), marginX, billY);
    billY += 4.4;
  }
  if (invoice.clientEmail.trim()) {
    doc.text(invoice.clientEmail.trim(), marginX, billY);
    billY += 4.4;
  }
  if (invoice.clientAddress.trim()) {
    const clientAddrLines = doc.splitTextToSize(invoice.clientAddress.trim(), 86);
    doc.text(clientAddrLines, marginX, billY);
    billY += clientAddrLines.length * 4.4;
  }

  // Meta rows right
  const metaLabelX = pageWidth - marginX - 66;
  const metaValX = pageWidth - marginX;
  const metaRows: [string, string][] = [
    ['Invoice #', invoice.invoiceNumber || '—'],
    ['Issue Date', formatReadableDate(invoice.issueDate)],
    ['Due Date', formatReadableDate(invoice.dueDate)],
    ['Terms', invoice.paymentTerms],
    ['Currency', invoice.currency],
  ];

  let metaY = billStartY + 1;
  for (const [label, value] of metaRows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, metaLabelX, metaY);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(15, 23, 42);
    doc.text(value, metaValX, metaY, { align: 'right' });
    metaY += 5.2;
  }

  y = Math.max(billY, metaY) + 9;

  // Table geometry
  const colDescX = marginX + 2;
  const colQtyX = pageWidth - marginX - 58;
  const colRateX = pageWidth - marginX - 30;
  const colAmtX = pageWidth - marginX - 2;
  const descMaxWidth = colQtyX - colDescX - 10;

  const drawTableHeader = (topY: number) => {
    doc.setFillColor(246, 247, 249);
    doc.rect(marginX, topY, contentWidth, 8.5, 'F');
    doc.setDrawColor(...accent.rgb);
    doc.setLineWidth(0.45);
    doc.line(marginX, topY + 8.5, pageWidth - marginX, topY + 8.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text('DESCRIPTION', colDescX, topY + 5.7);
    doc.text('QTY', colQtyX, topY + 5.7, { align: 'right' });
    doc.text('RATE', colRateX, topY + 5.7, { align: 'right' });
    doc.text('AMOUNT', colAmtX, topY + 5.7, { align: 'right' });
    return topY + 8.5;
  };

  y = drawTableHeader(y);

  const visibleItems =
    invoice.items.length > 0
      ? invoice.items
      : [{ id: 'empty', description: 'Line item', quantity: 0, rate: 0 }];

  visibleItems.forEach((item, index) => {
    const descText = item.description.trim() || 'Untitled item';
    const descLines = doc.splitTextToSize(descText, descMaxWidth);
    const rowHeight = Math.max(10, descLines.length * 4.5 + 5.5);

    if (y + rowHeight > pageHeight - 36) {
      doc.addPage();
      doc.setFillColor(...accent.rgb);
      doc.rect(0, 0, pageWidth, 2.5, 'F');
      y = 16;
      y = drawTableHeader(y);
    }

    const lineAmt = totals.lineAmounts[index] ?? 0;
    const textY = y + 5.8;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(descLines, colDescX, textY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(String(item.quantity ?? 0), colQtyX, textY, { align: 'right' });
    doc.text(formatCurrencyPdf(Number(item.rate) || 0, invoice.currency), colRateX, textY, {
      align: 'right',
    });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(formatCurrencyPdf(lineAmt, invoice.currency), colAmtX, textY, {
      align: 'right',
    });

    y += rowHeight;
    doc.setDrawColor(235, 238, 242);
    doc.setLineWidth(0.25);
    doc.line(marginX, y, pageWidth - marginX, y);
  });

  // Totals block
  if (y + 48 > pageHeight - 20) {
    doc.addPage();
    doc.setFillColor(...accent.rgb);
    doc.rect(0, 0, pageWidth, 2.5, 'F');
    y = 20;
  }

  y += 7;
  const totalsLabelX = pageWidth - marginX - 72;
  const totalsValX = pageWidth - marginX - 2;

  const drawTotalRow = (label: string, value: string, muted = false) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(muted ? 100 : 71, muted ? 116 : 85, muted ? 139 : 105);
    doc.text(label, totalsLabelX, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(value, totalsValX, y, { align: 'right' });
    y += 5.8;
  };

  drawTotalRow('Subtotal', formatCurrencyPdf(totals.subtotal, invoice.currency));

  if (totals.discountAmount > 0) {
    const discLabel =
      invoice.discountType === 'percent'
        ? `Discount (${invoice.discountValue}%)`
        : 'Discount';
    drawTotalRow(
      discLabel,
      `-${formatCurrencyPdf(totals.discountAmount, invoice.currency)}`,
      true
    );
  }

  if (invoice.taxRate > 0) {
    const taxName = invoice.taxLabel.trim() || 'Tax';
    drawTotalRow(
      `${taxName} (${invoice.taxRate}%)`,
      formatCurrencyPdf(totals.taxAmount, invoice.currency)
    );
  }

  y += 1.5;
  doc.setFillColor(...accent.rgb);
  doc.rect(totalsLabelX - 4, y - 1, pageWidth - marginX - (totalsLabelX - 4), 10.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text('Total Due', totalsLabelX, y + 5.7);
  doc.setFontSize(11);
  doc.text(formatCurrencyPdf(totals.total, invoice.currency), totalsValX, y + 5.7, {
    align: 'right',
  });

  y += 18;

  // Notes & Payment details footer
  const hasNotes = Boolean(invoice.notes.trim());
  const hasPayment = Boolean(invoice.paymentDetails.trim());

  if (hasNotes || hasPayment) {
    if (y + 30 > pageHeight - 16) {
      doc.addPage();
      doc.setFillColor(...accent.rgb);
      doc.rect(0, 0, pageWidth, 2.5, 'F');
      y = 20;
    }

    doc.setDrawColor(226, 230, 236);
    doc.setLineWidth(0.3);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 7;

    const colWidth = hasNotes && hasPayment ? (contentWidth - 10) / 2 : contentWidth;

    if (hasPayment) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('PAYMENT DETAILS', marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(51, 65, 85);
      const payLines = doc.splitTextToSize(invoice.paymentDetails.trim(), colWidth);
      doc.text(payLines, marginX, y + 5);
    }

    if (hasNotes) {
      const notesX = hasPayment ? marginX + colWidth + 10 : marginX;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('NOTES', notesX, y);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      doc.setTextColor(51, 65, 85);
      const noteLines = doc.splitTextToSize(invoice.notes.trim(), colWidth);
      doc.text(noteLines, notesX, y + 5);
    }
  }

  // Subtle page footer
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    const footerLeft = invoice.fromName.trim()
      ? `${invoice.fromName.trim()}  ·  Invoice ${invoice.invoiceNumber}`
      : `Invoice ${invoice.invoiceNumber}`;
    doc.text(footerLeft, marginX, pageHeight - 8);
    if (pageCount > 1) {
      doc.text(`Page ${i} of ${pageCount}`, pageWidth - marginX, pageHeight - 8, {
        align: 'right',
      });
    }
  }

  const filename = `${safeFilename(invoice.invoiceNumber || 'invoice')}.pdf`;
  doc.save(filename);
}
