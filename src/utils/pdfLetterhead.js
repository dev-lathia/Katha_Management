import appLogo from '../assets/logo.png'

/**
 * Shared branded print layout for Mehman PDF exports.
 * Opens a new window with a letterhead (logo + event name), stat cards,
 * the given content, a faint logo watermark and a repeating footer,
 * then triggers the browser's Print / Save as PDF dialog.
 */

export const escapeHtml = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])
  )

const EVENT_GU = 'શ્રીમદ્ ભાગવત કથા'
const EVENT_EN = 'Shreemad Bhagwat Katha'
const VENUE = 'SalangpurDham'

/**
 * @param {object} opts
 * @param {string} opts.reportTitle    - e.g. "Pending Bhet Distribution Report"
 * @param {string} [opts.scopeLabel]   - e.g. "Pending Bhet Only"
 * @param {{label: string, value: string|number, tone?: string}[]} [opts.stats]
 * @param {string} opts.contentHtml    - main body (table / lists)
 * @param {'portrait'|'landscape'} [opts.orientation]
 * @param {string} [opts.extraCss]
 */
export function openBrandedPrint({
  reportTitle,
  scopeLabel = '',
  stats = [],
  contentHtml,
  orientation = 'portrait',
  extraCss = '',
}) {
  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    alert('Please allow popups to open the printable PDF view.')
    return
  }

  const logoUrl = new URL(appLogo, window.location.href).href
  const now = new Date()
  const printedAt = now.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
  const refNo = `KTH-${now.toISOString().slice(0, 10).replace(/-/g, '')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`

  const statsHtml = stats.length
    ? `<div class="stats">${stats
        .map(
          (s) => `
          <div class="stat ${s.tone || ''}">
            <div class="stat-value">${escapeHtml(s.value)}</div>
            <div class="stat-label">${escapeHtml(s.label)}</div>
          </div>`
        )
        .join('')}</div>`
    : ''

  printWindow.document.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(`${EVENT_EN} - ${reportTitle}`)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Gujarati:wght@500;700;800&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 ${orientation}; margin: 12mm 11mm 16mm; }
    :root {
      --maroon: #7a1f1a;
      --maroon-dark: #5c1512;
      --gold: #b8892d;
      --gold-soft: #f6ead0;
      --ink: #1f2937;
      --muted: #6b7280;
      --line: #e7e1d6;
      --zebra: #fcfaf6;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; }
    body {
      font-family: "Inter", "Noto Sans Gujarati", -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      color: var(--ink);
      padding: 14px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      background: #fff;
    }
    .gu { font-family: "Noto Sans Gujarati", "Shruti", sans-serif; }

    /* Toolbar (screen only) */
    .toolbar {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      margin: -14px -14px 16px; padding: 10px 14px;
      background: #faf7f2; border-bottom: 1px solid var(--line);
      font-size: 12px; color: var(--muted);
    }
    .toolbar button {
      border: none; padding: 8px 16px; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 12px;
    }
    .btn-print { background: var(--maroon); color: #fff; }
    .btn-close { background: #e5e7eb; color: #374151; margin-left: 6px; }

    /* Letterhead */
    .letterhead {
      display: grid; grid-template-columns: 78px 1fr auto; align-items: center; gap: 14px;
      padding-bottom: 10px;
    }
    .letterhead img { width: 78px; height: 78px; object-fit: contain; }
    .event-gu { font-size: 22px; font-weight: 800; color: var(--maroon); line-height: 1.2; margin: 0; }
    .event-en { font-size: 12px; font-weight: 700; letter-spacing: 0.18em; text-transform: uppercase; color: var(--gold); margin-top: 2px; }
    .venue { font-size: 11px; color: var(--muted); margin-top: 2px; letter-spacing: 0.04em; }
    .doc-meta { text-align: right; font-size: 10px; color: var(--muted); line-height: 1.6; }
    .doc-meta strong { color: var(--ink); font-weight: 600; }
    .rule { height: 4px; border-top: 2px solid var(--maroon); border-bottom: 1px solid var(--gold); margin-bottom: 14px; }

    /* Report title band */
    .report-band {
      display: flex; justify-content: space-between; align-items: flex-end; gap: 12px;
      margin-bottom: 12px;
    }
    .report-title { font-size: 17px; font-weight: 800; color: var(--ink); margin: 0; }
    .scope-chip {
      display: inline-block; font-size: 10px; font-weight: 700; color: var(--maroon);
      background: var(--gold-soft); border: 1px solid #e9d3a4; border-radius: 999px; padding: 3px 10px;
      white-space: nowrap;
    }

    /* Stat cards */
    .stats { display: flex; gap: 8px; margin-bottom: 14px; flex-wrap: wrap; }
    .stat {
      flex: 1 1 0; min-width: 110px; border: 1px solid var(--line); border-left: 3px solid var(--gold);
      border-radius: 6px; padding: 7px 10px; background: #fff;
    }
    .stat.maroon { border-left-color: var(--maroon); }
    .stat.green { border-left-color: #15803d; }
    .stat.orange { border-left-color: #ea580c; }
    .stat.rose { border-left-color: #be185d; }
    .stat-value { font-size: 16px; font-weight: 800; color: var(--ink); }
    .stat-label { font-size: 9.5px; font-weight: 600; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; margin-top: 1px; }

    /* Tables */
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    thead { display: table-header-group; }
    th {
      background: var(--maroon); color: #fff; font-weight: 700; font-size: 10px;
      text-transform: uppercase; letter-spacing: 0.04em;
      padding: 7px 8px; text-align: left; border: none;
    }
    th:first-child { border-top-left-radius: 5px; }
    th:last-child { border-top-right-radius: 5px; }
    td { padding: 6px 8px; border-bottom: 1px solid var(--line); vertical-align: top; }
    tbody tr:nth-child(even) td { background: var(--zebra); }
    tr { break-inside: avoid; }
    td.num { text-align: center; color: var(--muted); font-weight: 600; }
    td.name { font-weight: 700; color: var(--ink); }
    td.center { text-align: center; }
    td.small { font-size: 9.5px; color: var(--muted); }

    .pill { display: inline-block; font-size: 9px; font-weight: 700; padding: 2px 7px; border-radius: 999px; white-space: nowrap; }
    .pill.done { background: #dcfce7; color: #166534; }
    .pill.pending { background: #fef3c7; color: #92400e; }
    .pill.haar { background: #fce7f3; color: #9d174d; }
    .pill.aarti { background: #ffedd5; color: #9a3412; }
    .pill.none { color: #9ca3af; background: transparent; }

    .empty { text-align: center; color: #9ca3af; padding: 26px; font-size: 13px; }

    /* Footer */
    .footer {
      position: fixed; left: 0; right: 0; bottom: 0;
      display: flex; justify-content: space-between; align-items: center;
      font-size: 9px; color: var(--muted); padding: 5px 2px 0; border-top: 1px solid var(--line);
      background: #fff;
    }
    .watermark {
      position: fixed; top: 50%; left: 50%; width: 360px; height: 360px;
      transform: translate(-50%, -45%); opacity: 0.045; z-index: -1; pointer-events: none;
    }
    .content { padding-bottom: 22px; }

    @media screen {
      body { max-width: ${orientation === 'landscape' ? '1120px' : '820px'}; margin: 0 auto; }
      .footer { position: static; margin-top: 18px; }
    }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0; }
    }
    ${extraCss}
  </style>
</head>
<body>
  <div class="toolbar no-print">
    <span>Preview · Use <strong>Save as PDF</strong> as the destination to download</span>
    <span>
      <button class="btn-print" onclick="window.print()">🖨️ Print / Save as PDF</button>
      <button class="btn-close" onclick="window.close()">Close</button>
    </span>
  </div>

  <img class="watermark" src="${logoUrl}" alt="" />

  <header class="letterhead">
    <img src="${logoUrl}" alt="Shreemad Bhagwat logo" />
    <div>
      <h1 class="event-gu gu">${EVENT_GU}</h1>
      <div class="event-en">${EVENT_EN}</div>
      <div class="venue">${VENUE} · Mehman Seva Desk</div>
    </div>
    <div class="doc-meta">
      <div><strong>Ref:</strong> ${refNo}</div>
      <div><strong>Printed:</strong> ${escapeHtml(printedAt)}</div>
    </div>
  </header>
  <div class="rule"></div>

  <div class="report-band">
    <h2 class="report-title">${escapeHtml(reportTitle)}</h2>
    ${scopeLabel ? `<span class="scope-chip">${escapeHtml(scopeLabel)}</span>` : ''}
  </div>

  ${statsHtml}

  <main class="content">
    ${contentHtml}
  </main>

  <footer class="footer">
    <span>${EVENT_EN} · ${VENUE}</span>
    <span>Generated from Katha Mehman Portal · ${escapeHtml(printedAt)}</span>
  </footer>

  <script>
    window.onload = function () {
      var go = function () { setTimeout(function () { window.print(); }, 300); };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
    };
  </script>
</body>
</html>`)
  printWindow.document.close()
}
