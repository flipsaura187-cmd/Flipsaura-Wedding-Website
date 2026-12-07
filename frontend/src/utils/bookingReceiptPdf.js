import { getStudioDisplayName, isStudioVerified } from "@/utils/razorpayBooking";

/**
 * Normalizes text to printable WinAnsi / ASCII-safe strings for PDF built-in fonts.
 */
function sanitizePdfText(value) {
  return String(value ?? "")
    .replace(/\u20B9/g, "Rs. ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapePdfString(value) {
  return sanitizePdfText(value)
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function formatPdfInr(amount) {
  const num = Math.round(Number(amount || 0));
  return `Rs. ${num.toLocaleString("en-IN")}`;
}

function formatPdfDate(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return sanitizePdfText(val);
  return sanitizePdfText(
    d.toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }) + " IST"
  );
}

function wrapPdfText(text, maxChars) {
  const clean = sanitizePdfText(text);
  if (!clean) return ["-"];
  const words = clean.split(" ");
  const lines = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length ? lines : ["-"];
}

function rgbFill(r, g, b) {
  return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} rg`;
}

function rgbStroke(r, g, b) {
  return `${(r / 255).toFixed(3)} ${(g / 255).toFixed(3)} ${(b / 255).toFixed(3)} RG`;
}

/**
 * Generates a standards-compliant A4 PDF-1.4 document bytes (Uint8Array)
 * strictly from backend-verified booking data. Zero external dependencies.
 */
export function buildBookingReceiptPdfBytes(booking) {
  if (!booking) {
    throw new Error("Booking data is required to generate receipt.");
  }
  const statusLower = String(booking.status || "").toLowerCase();
  if (statusLower !== "paid" && statusLower !== "confirmed") {
    throw new Error("PDF receipt can only be generated for paid or confirmed bookings.");
  }

  const PAGE_W = 595.28;
  const PAGE_H = 841.89;
  const MARGIN = 40;
  const CONTENT_W = PAGE_W - MARGIN * 2;

  const bookingRef = sanitizePdfText(booking.bookingReference || booking._id || "BOOKING");
  const item = booking.item || {};
  const vendor = booking.vendor || item.vendor || {};
  const studioName = sanitizePdfText(getStudioDisplayName(item, vendor));
  const studioVerified = isStudioVerified(vendor);
  const pkgDetails = booking.packageDetails || {};
  const pricing = booking.pricingBreakdown || {};

  const paidInr =
    Number(booking.payment?.amountPaise) > 0
      ? Math.round(Number(booking.payment.amountPaise) / 100)
      : Math.round(Number(booking.amount || 0));
  const baseInr = Math.round(Number(pricing.basePrice || booking.amount || paidInr));
  const discountInr = Math.round(Number(pricing.discountAmount || 0));
  const deliverables = Array.isArray(pkgDetails.deliverables) ? pkgDetails.deliverables : [];

  const pages = [[]];
  let curPageIdx = 0;
  let cursorY = PAGE_H - 36;

  const pushCmd = (cmd) => {
    pages[curPageIdx].push(cmd);
  };

  const drawText = (text, x, y, { font = "F1", size = 10, color = [42, 23, 38] } = {}) => {
    pushCmd("BT");
    pushCmd(`/${font} ${size} Tf`);
    pushCmd(rgbFill(...color));
    pushCmd(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
    pushCmd(`(${escapePdfString(text)}) Tj`);
    pushCmd("ET");
  };

  const drawRightText = (text, rightX, y, { font = "F1", size = 10, color = [42, 23, 38] } = {}) => {
    // Approximate Helvetica average glyph width factor for crisp right alignment
    const clean = sanitizePdfText(text);
    const estWidth = clean.length * size * (font === "F2" ? 0.54 : 0.51);
    drawText(clean, Math.max(MARGIN + 10, rightX - estWidth), y, { font, size, color });
  };

  const drawRect = (x, yBottom, w, h, { fill = null, stroke = null, lineWidth = 0.8 } = {}) => {
    pushCmd(`${lineWidth} w`);
    if (fill) pushCmd(rgbFill(...fill));
    if (stroke) pushCmd(rgbStroke(...stroke));
    const op = fill && stroke ? "B" : fill ? "f" : "S";
    pushCmd(`${x.toFixed(2)} ${yBottom.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${op}`);
  };

  const ensureSpace = (neededHeight) => {
    if (cursorY - neededHeight < 58) {
      curPageIdx += 1;
      pages.push([]);
      cursorY = PAGE_H - 48;
      drawRect(0, PAGE_H - 28, PAGE_W, 28, { fill: [139, 30, 63] });
      drawText(`BEPLANR BY FLIPSAURA  |  RECEIPT CONTINUATION  (${bookingRef})`, MARGIN, PAGE_H - 18, {
        font: "F2",
        size: 9,
        color: [252, 249, 244],
      });
      cursorY = PAGE_H - 50;
    }
  };

  // Page 1 ivory canvas background band at top
  drawRect(0, PAGE_H - 118, PAGE_W, 118, { fill: [139, 30, 63] });
  drawRect(0, PAGE_H - 122, PAGE_W, 4, { fill: [212, 175, 122] });

  drawText("BEPLANR", MARGIN, PAGE_H - 48, { font: "F2", size: 22, color: [255, 253, 249] });
  drawText("BY FLIPSAURA  |  LUXURY WEDDING & PHOTOGRAPHY SERVICES", MARGIN, PAGE_H - 66, {
    font: "F1",
    size: 8.5,
    color: [245, 237, 224],
  });
  drawText("OFFICIAL BOOKING CONFIRMATION & PAYMENT RECEIPT", MARGIN, PAGE_H - 96, {
    font: "F2",
    size: 10.5,
    color: [212, 175, 122],
  });

  // Top-right verified badge & reference inside header
  drawRightText("STATUS: PAID & CONFIRMED", PAGE_W - MARGIN, PAGE_H - 46, {
    font: "F2",
    size: 9.5,
    color: [212, 252, 224],
  });
  drawRightText(`Ref: ${bookingRef}`, PAGE_W - MARGIN, PAGE_H - 64, {
    font: "F2",
    size: 11,
    color: [255, 253, 249],
  });
  drawRightText(`Issued: ${formatPdfDate(booking.payment?.paidAt || booking.updatedAt || new Date())}`, PAGE_W - MARGIN, PAGE_H - 82, {
    font: "F1",
    size: 8,
    color: [245, 237, 224],
  });

  cursorY = PAGE_H - 144;

  // SECTION 1: Two side-by-side cards (Customer Info + Photographer Studio Info) — dynamic height & full text wrapping
  const cardW = (CONTENT_W - 14) / 2;
  const custNameLines = wrapPdfText(booking.name || "Valued Customer", 28);
  const custEmailLines = wrapPdfText(`Email: ${booking.email || "-"}`, 35);
  const studioTitleLines = wrapPdfText(studioName, 30);
  const studioLoc = [item.city, item.state].filter(Boolean).join(", ") || "India";
  const studioLocLines = wrapPdfText(`Location: ${studioLoc}`, 34);
  const studioPhone = item.contactPhone || vendor.phone || "-";

  const leftColH = 26 + custNameLines.length * 14 + 16 + custEmailLines.length * 13 + 12;
  const rightColH =
    26 +
    studioTitleLines.length * 14 +
    studioLocLines.length * 13 +
    16 +
    (studioVerified ? 16 : 0) +
    12;
  const twoColHeight = Math.max(98, leftColH, rightColH);

  ensureSpace(twoColHeight + 16);
  drawRect(MARGIN, cursorY - twoColHeight, cardW, twoColHeight, {
    fill: [252, 249, 244],
    stroke: [230, 214, 192],
  });
  drawRect(MARGIN + cardW + 14, cursorY - twoColHeight, cardW, twoColHeight, {
    fill: [252, 249, 244],
    stroke: [230, 214, 192],
  });

  drawText("CUSTOMER DETAILS", MARGIN + 12, cursorY - 18, { font: "F2", size: 8.5, color: [139, 30, 63] });
  let ly = cursorY - 36;
  for (const nameLine of custNameLines) {
    drawText(nameLine, MARGIN + 12, ly, { font: "F2", size: 10.5 });
    ly -= 14;
  }
  ly -= 2;
  drawText(`Phone: ${booking.phone || "-"}`, MARGIN + 12, ly, { font: "F1", size: 9, color: [90, 70, 82] });
  ly -= 15;
  for (const emailLine of custEmailLines) {
    drawText(emailLine, MARGIN + 12, ly, { font: "F1", size: 8.8, color: [90, 70, 82] });
    ly -= 13;
  }

  const rightCardX = MARGIN + cardW + 26;
  drawText("PHOTOGRAPHER / STUDIO", rightCardX, cursorY - 18, { font: "F2", size: 8.5, color: [139, 30, 63] });
  let ryCard = cursorY - 36;
  for (const stLine of studioTitleLines) {
    drawText(stLine, rightCardX, ryCard, { font: "F2", size: 10.5 });
    ryCard -= 14;
  }
  ryCard -= 2;
  for (const locLine of studioLocLines) {
    drawText(locLine, rightCardX, ryCard, { font: "F1", size: 9, color: [90, 70, 82] });
    ryCard -= 13;
  }
  drawText(`Studio Contact: ${studioPhone}`, rightCardX, ryCard, { font: "F1", size: 9, color: [90, 70, 82] });
  ryCard -= 15;
  if (studioVerified) {
    drawText("Status: Verified Studio Partner", rightCardX, ryCard, { font: "F2", size: 8.5, color: [4, 120, 87] });
  }

  cursorY -= twoColHeight + 16;

  // SECTION 2: Event Schedule & Location
  const addrLines = wrapPdfText(booking.address || "Not specified", 74);
  const eventBoxH = 66 + addrLines.length * 13;
  ensureSpace(eventBoxH + 14);
  drawRect(MARGIN, cursorY - eventBoxH, CONTENT_W, eventBoxH, {
    fill: [255, 253, 249],
    stroke: [230, 214, 192],
  });
  drawText("EVENT SCHEDULE & SHOOT LOCATION", MARGIN + 12, cursorY - 18, {
    font: "F2",
    size: 8.5,
    color: [139, 30, 63],
  });
  drawText(`Event Date: ${booking.eventDate || "-"}`, MARGIN + 12, cursorY - 36, { font: "F2", size: 9.5 });
  drawText(`Preferred Time: ${booking.eventTime || "To be coordinated"}`, MARGIN + 205, cursorY - 36, { font: "F1", size: 9.5 });
  drawText(`Occasion: ${booking.occasionType || "Wedding Photography"}`, MARGIN + 12, cursorY - 52, {
    font: "F1",
    size: 9.5,
  });
  addrLines.forEach((line, idx) => {
    const prefix = idx === 0 ? "Venue / Address: " : "                ";
    drawText(`${prefix}${line}`, MARGIN + 12, cursorY - 68 - idx * 13, {
      font: "F1",
      size: 9,
      color: [70, 56, 65],
    });
  });

  cursorY -= eventBoxH + 16;

  // SECTION 3: Selected Package & Deliverables (page-overflow safe)
  const pkgTitle = sanitizePdfText(pkgDetails.title || item.title || "Photography Package");
  const pkgDescLines = pkgDetails.description ? wrapPdfText(pkgDetails.description, 84) : [];
  const wrappedDeliverables = [];
  for (const d of deliverables) {
    const dLines = wrapPdfText(`* ${d}`, 82);
    wrappedDeliverables.push(...dLines);
  }

  const pkgHeaderH = 48 + (pkgDescLines.length ? pkgDescLines.length * 12 + 6 : 0);
  ensureSpace(pkgHeaderH + 30);
  drawRect(MARGIN, cursorY - pkgHeaderH, CONTENT_W, pkgHeaderH, {
    fill: [252, 249, 244],
    stroke: [230, 214, 192],
  });
  drawText("SELECTED PHOTOGRAPHY PACKAGE & DELIVERABLES", MARGIN + 12, cursorY - 18, {
    font: "F2",
    size: 8.5,
    color: [139, 30, 63],
  });
  const tierLabel = pkgDetails.packageKey ? ` (${String(pkgDetails.packageKey).toUpperCase()} TIER)` : "";
  drawText(`${pkgTitle}${tierLabel}`, MARGIN + 12, cursorY - 36, { font: "F2", size: 11 });

  let py = cursorY - 52;
  if (pkgDescLines.length) {
    for (const line of pkgDescLines) {
      drawText(line, MARGIN + 12, py, { font: "F1", size: 9, color: [90, 70, 82] });
      py -= 12;
    }
  }

  cursorY -= pkgHeaderH + 6;
  if (wrappedDeliverables.length) {
    ensureSpace(26);
    drawText("Included Deliverables:", MARGIN + 12, cursorY - 10, {
      font: "F2",
      size: 8.8,
      color: [42, 23, 38],
    });
    cursorY -= 22;
    for (const dl of wrappedDeliverables) {
      ensureSpace(16);
      drawRect(MARGIN, cursorY - 13, CONTENT_W, 15, { fill: [252, 249, 244] });
      drawText(dl, MARGIN + 16, cursorY - 9, { font: "F1", size: 9, color: [60, 48, 56] });
      cursorY -= 15;
    }
  }

  cursorY -= 12;

  // SECTION 4: Payment & Pricing Breakdown Table
  const paymentBoxH = 190;
  ensureSpace(paymentBoxH + 24);
  drawRect(MARGIN, cursorY - paymentBoxH, CONTENT_W, paymentBoxH, {
    fill: [255, 253, 249],
    stroke: [212, 175, 122],
    lineWidth: 1.1,
  });
  drawRect(MARGIN, cursorY - 28, CONTENT_W, 28, { fill: [245, 237, 224] });
  drawText("PAYMENT & PRICING BREAKDOWN", MARGIN + 12, cursorY - 18, {
    font: "F2",
    size: 9,
    color: [139, 30, 63],
  });

  const rows = [
    ["Base Package Amount", formatPdfInr(baseInr)],
    ["GST & Taxes", "Included in package (0% extra)"],
    ["Promo Discount", formatPdfInr(discountInr)],
  ];

  let ry = cursorY - 48;
  for (const [label, val] of rows) {
    drawText(label, MARGIN + 14, ry, { font: "F1", size: 9.5, color: [70, 56, 65] });
    drawRightText(val, PAGE_W - MARGIN - 14, ry, { font: "F2", size: 9.5 });
    ry -= 20;
  }

  // Horizontal divider before Total Paid
  pushCmd(rgbStroke(212, 175, 122));
  pushCmd("0.9 w");
  pushCmd(`${(MARGIN + 12).toFixed(2)} ${(ry + 8).toFixed(2)} m ${(PAGE_W - MARGIN - 12).toFixed(2)} ${(ry + 8).toFixed(2)} l S`);

  ry -= 8;
  drawText("Total Paid", MARGIN + 14, ry, { font: "F2", size: 12, color: [139, 30, 63] });
  drawRightText(formatPdfInr(paidInr), PAGE_W - MARGIN - 14, ry, {
    font: "F2",
    size: 13,
    color: [139, 30, 63],
  });

  // Payment metadata block
  ry -= 26;
  drawText(`Booking Reference: ${bookingRef}`, MARGIN + 14, ry, { font: "F1", size: 8.8, color: [70, 56, 65] });
  drawRightText(`Payment Status: ${statusLower.toUpperCase()}`, PAGE_W - MARGIN - 14, ry, {
    font: "F2",
    size: 8.8,
    color: [4, 120, 87],
  });

  ry -= 16;
  drawText(`Payment Transaction ID: ${booking.payment?.paymentId || "-"}`, MARGIN + 14, ry, {
    font: "F1",
    size: 8.8,
    color: [70, 56, 65],
  });
  ry -= 15;
  drawText(`Razorpay Order ID: ${booking.payment?.orderId || "-"}`, MARGIN + 14, ry, {
    font: "F1",
    size: 8.8,
    color: [70, 56, 65],
  });
  ry -= 15;
  drawText(`Payment Date: ${formatPdfDate(booking.payment?.paidAt || booking.updatedAt)}`, MARGIN + 14, ry, {
    font: "F1",
    size: 8.8,
    color: [70, 56, 65],
  });

  // Footer on every page
  pages.forEach((cmds, idx) => {
    const fCmds = [
      `${rgbStroke(230, 214, 192)} 0.6 w ${MARGIN} 42 m ${PAGE_W - MARGIN} 42 l S`,
      `BT /F1 8 Tf ${rgbFill(122, 100, 112)} 1 0 0 1 ${MARGIN} 28 Tm (Beplanr by FlipsAura - Verified Booking Receipt (${escapePdfString(bookingRef)})  |  Support: support@beplanr.com) Tj ET`,
      `BT /F1 8 Tf ${rgbFill(122, 100, 112)} 1 0 0 1 ${(PAGE_W - MARGIN - 55).toFixed(2)} 28 Tm (Page ${idx + 1} of ${pages.length}) Tj ET`,
    ];
    cmds.push(...fCmds);
  });

  // Assemble deterministic PDF 1.4 objects
  // Object IDs: 1=Catalog, 2=Pages, 3=FontRegular(F1), 4=FontBold(F2), 5..=(Page, ContentStream pairs)
  const objects = [];
  const pageObjIds = [];
  let nextObjId = 5;

  const pageEntries = pages.map((cmds) => {
    const pageId = nextObjId++;
    const contentId = nextObjId++;
    pageObjIds.push(pageId);
    return { pageId, contentId, stream: cmds.join("\n") };
  });

  objects[1] = `1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`;
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageObjIds.length} >>\nendobj\n`;
  objects[3] = `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n`;
  objects[4] = `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n`;

  for (const entry of pageEntries) {
    objects[entry.pageId] =
      `${entry.pageId} 0 obj\n` +
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${entry.contentId} 0 R >>\n` +
      `endobj\n`;
    const streamLen = new TextEncoder().encode(entry.stream).length;
    objects[entry.contentId] =
      `${entry.contentId} 0 obj\n<< /Length ${streamLen} >>\nstream\n${entry.stream}\nendstream\nendobj\n`;
  }

  let pdfStr = "%PDF-1.4\n";
  const offsets = [0];
  const encoder = new TextEncoder();

  for (let id = 1; id < nextObjId; id++) {
    offsets[id] = encoder.encode(pdfStr).length;
    pdfStr += objects[id];
  }

  const xrefOffset = encoder.encode(pdfStr).length;
  pdfStr += `xref\n0 ${nextObjId}\n`;
  pdfStr += "0000000000 65535 f \n";
  for (let id = 1; id < nextObjId; id++) {
    pdfStr += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  }
  pdfStr += `trailer\n<< /Size ${nextObjId} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return encoder.encode(pdfStr);
}

/**
 * Generates and downloads BEPLANR-<bookingReference>.pdf in the browser.
 */
export function downloadBookingReceiptPdf(booking) {
  const bytes = buildBookingReceiptPdfBytes(booking);
  const rawRef = String(booking.bookingReference || booking._id || "BOOKING")
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, "-");
  const filename = `BEPLANR-${rawRef}.pdf`;

  const blob = new Blob([bytes], { type: "application/pdf" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return filename;
}
