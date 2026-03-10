import * as XLSX from 'xlsx';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ─── JSON Export ──────────────────────────────────────────────────────────────

export function exportToJSON(validationReport, clashReport, filename = 'bim-validation-report.json') {
    const data = {
        exportedAt: new Date().toISOString(),
        validation: validationReport,
        clashes: clashReport,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    downloadBlob(blob, filename);
}

// ─── HTML Export ──────────────────────────────────────────────────────────────

export function exportToHTML(validationReport, clashReport, filename = 'bim-validation-report.html') {
    const { classSummary = {}, total = 0, passed = 0, failed = 0, clashes = 0, failedElements = [] } = validationReport || {};
    const allClashes = clashReport?.allClashes || [];

    const severityColor = (s) => {
        if (s === 'CRITICAL') return '#ff2020';
        if (s === 'MAJOR') return '#ff8800';
        if (s === 'MINOR') return '#ffcc00';
        return '#44dd88';
    };

    const classRows = Object.entries(classSummary)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([cls, s]) => `
            <tr>
                <td>${cls}</td>
                <td style="text-align:right">${s.total}</td>
                <td style="text-align:right;color:#4ade80">${s.passed}</td>
                <td style="text-align:right;color:#f56565">${s.failed}</td>
            </tr>`).join('');

    const clashRows = allClashes.slice(0, 200).map((c, i) => `
            <tr>
                <td>${i + 1}</td>
                <td>${c.elemA?.ifcClass ?? '?'}</td>
                <td>${c.elemB?.ifcClass ?? '?'}</td>
                <td>${c.pairLabel ?? ''}</td>
                <td style="text-align:right">${c.volume?.toFixed(3) ?? '0.000'} m³</td>
                <td style="color:${severityColor(c.severity?.label)};font-weight:700">${c.severity?.label ?? 'TRIVIAL'}</td>
            </tr>`).join('');

    const failedRows = failedElements.slice(0, 100).map(el => `
            <tr>
                <td>${el.id}</td>
                <td>${el.className}</td>
                <td style="color:#f56565">Missing required properties</td>
            </tr>`).join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>BIM Validation Report</title>
<style>
  body { font-family: Inter, system-ui, sans-serif; background:#0f172a; color:#e2e8f0; padding:40px; }
  h1 { font-size:1.8rem; background:linear-gradient(135deg,#3b82f6,#8b5cf6); -webkit-background-clip:text; -webkit-text-fill-color:transparent; margin-bottom:4px; }
  .meta { color:#64748b; font-size:0.85rem; margin-bottom:36px; }
  h2 { font-size:1.1rem; color:#60a5fa; margin:32px 0 12px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px; }
  .stats { display:flex; gap:24px; margin-bottom:24px; flex-wrap:wrap; }
  .stat-box { background:rgba(30,41,59,0.8); padding:16px 24px; border-radius:12px; border:1px solid rgba(255,255,255,0.08); text-align:center; }
  .stat-val { font-size:2rem; font-weight:700; }
  .stat-lbl { font-size:0.75rem; color:#64748b; text-transform:uppercase; letter-spacing:1px; margin-top:4px; }
  table { width:100%; border-collapse:collapse; font-size:0.85rem; }
  th { padding:10px 14px; background:rgba(30,41,59,0.7); text-align:left; color:#94a3b8; font-size:0.75rem; text-transform:uppercase; letter-spacing:0.8px; }
  td { padding:10px 14px; border-bottom:1px solid rgba(255,255,255,0.05); }
  tr:hover td { background:rgba(59,130,246,0.05); }
  .badge { display:inline-block; padding:2px 8px; border-radius:4px; font-weight:700; font-size:0.75rem; }
</style>
</head>
<body>
<h1>🏗️ BIM Validation Report</h1>
<div class="meta">Generated: ${new Date().toLocaleString()} · Total Elements: ${total}</div>

<h2>📊 Validation Overview</h2>
<div class="stats">
  <div class="stat-box"><div class="stat-val" style="color:#60a5fa">${total}</div><div class="stat-lbl">Total</div></div>
  <div class="stat-box"><div class="stat-val" style="color:#4ade80">${passed}</div><div class="stat-lbl">Passed</div></div>
  <div class="stat-box"><div class="stat-val" style="color:#f56565">${failed}</div><div class="stat-lbl">Failed</div></div>
  <div class="stat-box"><div class="stat-val" style="color:#fb923c">${clashes}</div><div class="stat-lbl">Clashes</div></div>
</div>

<h2>📋 Class Summary</h2>
<table>
  <thead><tr><th>IFC Class</th><th style="text-align:right">Total</th><th style="text-align:right">Passed</th><th style="text-align:right">Failed</th></tr></thead>
  <tbody>${classRows}</tbody>
</table>

${allClashes.length > 0 ? `
<h2>⚡ Clash Report (${allClashes.length})</h2>
<table>
  <thead><tr><th>#</th><th>Element A</th><th>Element B</th><th>Disciplines</th><th style="text-align:right">Overlap</th><th>Severity</th></tr></thead>
  <tbody>${clashRows}</tbody>
</table>` : '<h2>⚡ Clashes</h2><p style="color:#4ade80">✅ No clashes detected.</p>'}

${failedElements.length > 0 ? `
<h2>❌ Failed Elements (${failedElements.length})</h2>
<table>
  <thead><tr><th>ID</th><th>Class</th><th>Reason</th></tr></thead>
  <tbody>${failedRows}</tbody>
</table>` : ''}
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, filename);
}

// ─── Excel Export ─────────────────────────────────────────────────────────────

export function exportToExcel(validationReport, clashReport, filename = 'bim-validation-report.xlsx') {
    const { classSummary = {}, total = 0, passed = 0, failed = 0 } = validationReport || {};
    const allClashes = clashReport?.allClashes || [];

    const wb = XLSX.utils.book_new();

    // ── Sheet 1: Summary ──────────────────────────────────────────────────────
    const summaryData = [
        ['BIM Validation Report'],
        ['Generated', new Date().toLocaleString()],
        [],
        ['Total Elements', total],
        ['Passed', passed],
        ['Failed', failed],
        ['Total Clashes', allClashes.length],
    ];
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

    // ── Sheet 2: Classes ──────────────────────────────────────────────────────
    const classHeader = [['IFC Class', 'Total', 'Passed', 'Failed', 'Pass Rate']];
    const classRows = Object.entries(classSummary)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([cls, s]) => [
            cls,
            s.total,
            s.passed,
            s.failed,
            s.total > 0 ? `${Math.round((s.passed / s.total) * 100)}%` : '0%',
        ]);
    const wsClasses = XLSX.utils.aoa_to_sheet([...classHeader, ...classRows]);
    wsClasses['!cols'] = [{ wch: 30 }, { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsClasses, 'Classes');

    // ── Sheet 3: Clashes ──────────────────────────────────────────────────────
    const clashHeader = [['#', 'Element A', 'Class A', 'Element B', 'Class B', 'Discipline Pair', 'Overlap Volume (m³)', 'Severity']];
    const clashRows = allClashes.slice(0, 10000).map((c, i) => [
        i + 1,
        c.idA,
        c.elemA?.ifcClass ?? '?',
        c.idB,
        c.elemB?.ifcClass ?? '?',
        c.pairLabel ?? '',
        parseFloat((c.volume ?? 0).toFixed(4)),
        c.severity?.label ?? 'TRIVIAL',
    ]);
    const wsClashes = XLSX.utils.aoa_to_sheet([...clashHeader, ...clashRows]);
    wsClashes['!cols'] = [{ wch: 5 }, { wch: 24 }, { wch: 22 }, { wch: 24 }, { wch: 22 }, { wch: 28 }, { wch: 20 }, { wch: 12 }];
    XLSX.utils.book_append_sheet(wb, wsClashes, 'Clashes');

    // ── Sheet 4: Failed Elements ──────────────────────────────────────────────
    const { failedElements = [] } = validationReport || {};
    const failHeader = [['Element ID', 'IFC Class', 'Issue']];
    const failRows = failedElements.map(el => [el.id, el.className, 'Missing required properties']);
    const wsFailed = XLSX.utils.aoa_to_sheet([...failHeader, ...failRows]);
    wsFailed['!cols'] = [{ wch: 30 }, { wch: 22 }, { wch: 36 }];
    XLSX.utils.book_append_sheet(wb, wsFailed, 'Failed Elements');

    XLSX.writeFile(wb, filename);
}
