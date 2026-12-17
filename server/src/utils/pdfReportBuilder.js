/**
 * Zero-dependency deterministic PDF generator (%PDF-1.4) for clean monthly financial reports.
 * Produces valid multi-section text-stream PDFs readable by Chrome, Acrobat, Preview, and pdf parsers.
 */

function escapePdfText(text) {
  return String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function formatMoney(amount) {
  const num = Number(amount || 0);
  const sign = num < 0 ? '-' : '';
  return `${sign}$${Math.abs(num).toFixed(2)}`;
}

function buildMonthlyPdfReport(report) {
  const lines = [];
  const pushLine = (text, opts = {}) => {
    lines.push({
      text: escapePdfText(text),
      bold: Boolean(opts.bold),
      size: opts.size || 10,
      gap: opts.gap || 15,
    });
  };

  pushLine(`Expense Tracker - Monthly Financial Statement (${report.month})`, {
    bold: true,
    size: 16,
    gap: 24,
  });
  pushLine(
    `Generated for: ${report.userName || 'Account Holder'} | Generated at: ${report.generatedAt.slice(0, 10)}`,
    {
      size: 9,
      gap: 20,
    }
  );

  pushLine('1. EXECUTIVE SUMMARY', { bold: true, size: 12, gap: 18 });
  pushLine(
    `Total Income: ${formatMoney(report.summary.totalIncome)}   |   Total Expenses: ${formatMoney(report.summary.totalExpenses)}`
  );
  pushLine(
    `Net Cash Flow / Savings: ${formatMoney(report.summary.netSavings)}   |   Savings Rate: ${report.summary.savingsRate}%`
  );
  pushLine(
    `All-Time Balance: ${formatMoney(report.summary.currentBalance)}   |   Transactions Count: ${report.summary.transactionCount}`,
    { gap: 20 }
  );

  pushLine('2. BUDGET PERFORMANCE', { bold: true, size: 12, gap: 18 });
  if (!report.budgets.length) {
    pushLine('No budgets configured for this month.', { gap: 18 });
  } else {
    report.budgets.slice(0, 8).forEach((b) => {
      pushLine(
        `- ${b.category} (${b.name}): Spent ${formatMoney(b.spent)} / ${formatMoney(b.limit)} (${b.usagePercentage}% used, ${b.status.toUpperCase()})`
      );
    });
    pushLine('', { gap: 6 });
  }

  pushLine('3. TOP SPENDING CATEGORIES', { bold: true, size: 12, gap: 18 });
  if (!report.topCategories.length) {
    pushLine('No expense categories recorded this month.', { gap: 18 });
  } else {
    report.topCategories.slice(0, 8).forEach((c) => {
      pushLine(
        `- ${c.category}: ${formatMoney(c.total)} (${c.percentage}% of expenses, ${c.count} items)`
      );
    });
    pushLine('', { gap: 6 });
  }

  pushLine('4. SAVINGS GOALS PROGRESS', { bold: true, size: 12, gap: 18 });
  if (!report.goals.length) {
    pushLine('No active savings goals found.', { gap: 18 });
  } else {
    report.goals.slice(0, 6).forEach((g) => {
      pushLine(
        `- ${g.title} [${g.status.toUpperCase()}]: ${formatMoney(g.currentAmount)} / ${formatMoney(g.targetAmount)} (${g.completionPercentage}%)`
      );
    });
    pushLine('', { gap: 6 });
  }

  pushLine('5. RECENT TRANSACTIONS', { bold: true, size: 12, gap: 18 });
  if (!report.transactions.length) {
    pushLine('No transactions recorded in this month.');
  } else {
    report.transactions.slice(0, 45).forEach((tx) => {
      const dateStr = new Date(tx.date).toISOString().slice(0, 10);
      const prefix = tx.type === 'income' ? '+' : '-';
      pushLine(
        `${dateStr} | ${tx.type.toUpperCase()} | ${tx.category} | ${tx.title} | ${prefix}${formatMoney(tx.amount)}`
      );
    });
  }

  // Paginate lines across US Letter pages (612 x 792)
  const pagesContent = [];
  let streamOps = [];
  let y = 748;

  for (const line of lines) {
    if (y < 56) {
      pagesContent.push(streamOps.join('\n'));
      streamOps = [];
      y = 748;
    }
    if (line.text.length > 0) {
      const fontName = line.bold ? 'F2' : 'F1';
      streamOps.push(`BT /${fontName} ${line.size} Tf 48 ${y} Td (${line.text}) Tj ET`);
    }
    y -= line.gap;
  }
  if (streamOps.length > 0 || pagesContent.length === 0) {
    pagesContent.push(streamOps.join('\n'));
  }

  const objects = [];
  const addObject = (body) => {
    objects.push(body);
    return objects.length;
  };

  const catalogObjId = addObject(''); // placeholder 1
  const pagesObjId = addObject(''); // placeholder 2
  const fontRegularId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');

  const pageIds = [];
  for (const content of pagesContent) {
    const contentLen = Buffer.byteLength(content, 'utf8');
    const contentObjId = addObject(`<< /Length ${contentLen} >>\nstream\n${content}\nendstream`);
    const pageObjId = addObject(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    pageIds.push(pageObjId);
  }

  objects[catalogObjId - 1] = `<< /Type /Catalog /Pages ${pagesObjId} 0 R >>`;
  objects[pagesObjId - 1] =
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((objBody, idx) => {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${idx + 1} 0 obj\n${objBody}\nendobj\n`;
  });

  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogObjId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}

module.exports = {
  buildMonthlyPdfReport,
};
