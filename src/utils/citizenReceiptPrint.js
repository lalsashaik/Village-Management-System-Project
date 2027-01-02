import QRCode from 'qrcode';

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDate(iso) {
  if (!iso) return new Date().toLocaleString('en-IN');
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildRowsHtml(rows = []) {
  return rows
    .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
    .map(
      ([label, val, teVal]) => `
        <tr>
          <td class="lbl">${escHtml(label)}</td>
          <td class="val">
            <div>${escHtml(val)}</div>
            ${teVal ? `<div class="te">${escHtml(teVal)}</div>` : ''}
          </td>
        </tr>`
    )
    .join('');
}

/**
 * Opens an official, print-ready A4 Citizen Acknowledgement or Cash Receipt window
 * (works 100% offline/static on Firebase Hosting without requiring backend PDF generation).
 */
export function openCitizenReceiptPrintView({ title, subtitleTe, referenceNumber, panchayatDetails = {}, rows = [], footerNote }) {
  if (typeof window === 'undefined') return;
  const p = panchayatDetails || {};
  const panchayatTitle = [
    p.panchayatName || p.villageName,
    p.mandalName,
    p.districtName,
  ]
    .filter(Boolean)
    .join(', ');
  const panchayatTitleTe = [
    p.panchayatNameTe || p.villageNameTe,
    p.mandalNameTe,
    p.districtNameTe,
  ]
    .filter(Boolean)
    .join(' • ');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(referenceNumber || title)} — Mana Ooru VMS-AP</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Plus Jakarta Sans', 'Noto Sans Telugu', sans-serif;
      color: #0f172a;
      background: #f8fafc;
      margin: 0;
      padding: 20px;
    }
    .sheet {
      max-width: 760px;
      margin: 0 auto;
      background: #ffffff;
      border: 1.5px solid #166534;
      border-radius: 10px;
      padding: 26px 28px;
    }
    .hdr {
      text-align: center;
      border-bottom: 2px solid #166534;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .hdr .portal { font-size: 13px; font-weight: 800; color: #166534; letter-spacing: 0.04em; text-transform: uppercase; }
    .hdr h1 { margin: 6px 0 3px; font-size: 19px; color: #0f172a; }
    .hdr .subte { font-family: 'Noto Sans Telugu', sans-serif; font-size: 14px; font-weight: 700; color: #166534; }
    .hdr .loc { margin-top: 6px; font-size: 12px; color: #334155; font-weight: 600; }
    .refbox {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: #ecfdf5;
      border: 1px solid #a7f3d0;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 16px;
      font-size: 13px;
    }
    .refcode { font-family: monospace; font-size: 16px; font-weight: 800; color: #166534; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12.5px; }
    td { border: 1px solid #cbd5e1; padding: 8px 11px; vertical-align: top; }
    td.lbl { width: 34%; font-weight: 700; background: #f8fafc; color: #334155; }
    td.val { color: #0f172a; font-weight: 600; }
    .te { font-family: 'Noto Sans Telugu', sans-serif; color: #166534; margin-top: 2px; font-weight: 600; }
    .note {
      font-size: 11.5px;
      line-height: 1.55;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 8px;
      padding: 11px 14px;
      color: #78350f;
    }
    .actions {
      margin-top: 16px;
      display: flex;
      justify-content: center;
      gap: 10px;
    }
    .btn {
      background: #166534;
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border-width: 1px; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="hdr">
      <div class="portal">Mana Ooru (మన ఊరు) • Grama Sachivalayam • Govt. of Andhra Pradesh</div>
      <h1>${escHtml(title)}</h1>
      ${subtitleTe ? `<div class="subte">${escHtml(subtitleTe)}</div>` : ''}
      ${panchayatTitle ? `<div class="loc">Gram Panchayat: ${escHtml(panchayatTitle)}${panchayatTitleTe ? ` (${escHtml(panchayatTitleTe)})` : ''}</div>` : ''}
    </div>

    <div class="refbox">
      <div><strong>Reference No:</strong> <span class="refcode">${escHtml(referenceNumber)}</span></div>
      <div><strong>Generated:</strong> ${escHtml(fmtDate(new Date().toISOString()))}</div>
    </div>

    <table>
      <tbody>
        ${buildRowsHtml(rows)}
      </tbody>
    </table>

    <div class="note">
      <strong>Official Notice / గమనిక:</strong> ${escHtml(
        footerNote ||
          'Verified and recorded in Mana Ooru (VMS-AP) Citizen Portal. Quote the Reference Number above at the Grama Sachivalayam counter or under Track Application to check real-time processing status.'
      )}
    </div>

    <div class="actions no-print">
      <button class="btn" onclick="window.print()">Print / Save as PDF</button>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=860,height=740');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

export function openAdvertisementAckPrint(record = {}) {
  const a = record.applicantDetails || {};
  const b = record.bannerDetails || {};
  const isOrg = a.applicantCategory === 'organization';
  openCitizenReceiptPrintView({
    title: 'Advertisement / Banner Display Permission — Acknowledgement',
    subtitleTe: 'బ్యానర్ / ప్రకటన ప్రదర్శన అనుమతి దరఖాస్తు రసీదు',
    referenceNumber: record.referenceNumber,
    panchayatDetails: record.panchayatDetails,
    rows: [
      ['Applicant Category / దరఖాస్తు రకం', isOrg ? 'Organization / Shop / Group' : 'Individual'],
      isOrg
        ? ['Organization Name / సంస్థ పేరు', a.organizationName, a.organizationNameTe]
        : ['Applicant Name / దరఖాస్తుదారు పేరు', a.applicantName, a.applicantNameTe],
      isOrg
        ? ['Representative / ప్రతినిధి పేరు', a.applicantName, a.applicantNameTe]
        : [`${a.guardianRelation || 'Guardian'} Name`, a.guardianName, a.guardianNameTe],
      ['Mobile / Aadhaar (Masked)', `${a.mobileNumber || '—'}  |  ${a.aadhaarMasked || 'Verified'}`],
      ['Address / చిరునామా', a.address, a.addressTe],
      ['Advertisement Type & Material', `${b.adType || ''} • ${b.bannerMaterial || ''}`],
      ['Dimensions & Count', `${b.widthFt} x ${b.heightFt} ft (${b.bannerCount || 1} banner(s) • ${b.totalAreaSqFt || ''} Sq.Ft)`],
      ['Display Center / ప్రదర్శన స్థలం', b.proposedLocation, b.proposedLocationTe],
      ['Display Period', `${b.fromDate || ''} to ${b.toDate || ''} (${b.totalDays || 1} day(s))`],
    ],
    footerNote:
      'Your application has been sent to the Gram Panchayat Level-1 Verifier for site check & cash tax fee collection, and then to the Panchayat Secretary for issuing the official QR Permission Slip.',
  });
}

export function openAdvertisementCashReceiptPrint(record = {}) {
  const a = record.applicantDetails || {};
  const fee = record.feeDetails || {};
  openCitizenReceiptPrintView({
    title: 'Gram Panchayat Advertisement Tax — Official Cash Receipt',
    subtitleTe: 'గ్రామ పంచాయతీ ప్రకటన పన్ను నగదు రసీదు',
    referenceNumber: fee.receiptNumber || record.referenceNumber,
    panchayatDetails: record.panchayatDetails,
    rows: [
      ['Application Reference No', record.referenceNumber],
      ['Cash Receipt Number', fee.receiptNumber || '—'],
      ['Applicant / Organization', a.organizationName || a.fullName || a.applicantName || '—', a.organizationNameTe || a.applicantNameTe],
      ['Mobile Number', a.mobileNumber || '—'],
      ['Display Fee Collected', `Rs. ${Number(fee.feeAmount || 0).toFixed(2)}`],
      ['Fine / Late Fee', `Rs. ${Number(fee.fineAmount || 0).toFixed(2)}`],
      ['Payment Mode', fee.paymentMode || 'Cash'],
      ['Payment Date', fmtDate(fee.paymentDate)],
      ['Verified & Collected By', fee.collectedByEmployeeId ? `Employee ID: ${fee.collectedByEmployeeId}` : 'Level-1 Verifier'],
    ],
    footerNote:
      'Cash tax payment verified at Gram Panchayat counter. Please await Panchayat Secretary Level-2 signature approval to collect your physical GP Permission Slip.',
  });
}

export function openGenericCitizenAckPrint({ kind = 'Service Request', receipt = {} }) {
  const citizen = receipt.citizenDetails || receipt;
  const p = receipt.panchayatDetails || {};
  const refNo =
    receipt.serviceRequestNumber ||
    receipt.applicationNumber ||
    receipt.appointmentNumber ||
    receipt.feedbackNumber ||
    receipt.referenceNumber ||
    '—';
  openCitizenReceiptPrintView({
    title: `${kind} — Citizen Acknowledgement`,
    subtitleTe: 'మన ఊరు పౌర సేవల దరఖాస్తు రసీదు',
    referenceNumber: refNo,
    panchayatDetails: p,
    rows: [
      ['Reference / Application Number', refNo],
      ['Citizen Name', citizen.fullName || receipt.fullName || '—'],
      citizen.guardianName
        ? [`${citizen.guardianRelation || 'Guardian'} Name`, citizen.guardianName]
        : ['Desk / Category', receipt.officialRole || receipt.category || receipt.complaintType || '—'],
      ['Mobile Number', citizen.mobileNumber || receipt.mobileNumber || '—'],
      citizen.aadhaarMasked ? ['Aadhaar (Masked)', citizen.aadhaarMasked] : [],
      receipt.certificateType?.name ? ['Requested Service', receipt.certificateType.name] : [],
      receipt.preferredDate ? ['Appointment Schedule', `${receipt.preferredDate} (${receipt.timeSlot || ''})`] : [],
      citizen.address ? ['Address / Details', citizen.address] : [],
    ],
  });
}

/**
 * Generates an official bilingual Telugu & English A4 GP Banner Display Permission Slip
 * complete with a scannable QR verification code and Panchayat Secretary signature block
 * directly on static Firebase Hosting without requiring an external Express PDF server.
 */
export async function openAdvertisementPermissionSlipPrint(record = {}) {
  if (typeof window === 'undefined') return;
  const a = record.applicantDetails || {};
  const b = record.bannerDetails || {};
  const fee = record.feeDetails || {};
  const p = record.panchayatDetails || {};
  const sec = record.secretaryDecision || {};
  const isOrg = a.applicantCategory === 'organization';
  const permNo = record.permissionNumber || record.referenceNumber || 'GP_ADV';
  const verifyUrl = `${window.location.origin}/public/services?verify=${encodeURIComponent(permNo)}`;

  let qrDataUrl = '';
  try {
    qrDataUrl = await QRCode.toDataURL(verifyUrl, { width: 136, margin: 1 });
  } catch {
    qrDataUrl = '';
  }

  const pEn = [p.panchayatName || p.villageName, p.mandalName, p.districtName].filter(Boolean).join(', ');
  const pTe = [p.panchayatNameTe || p.villageNameTe, p.mandalNameTe, p.districtNameTe].filter(Boolean).join(' • ');

  const rows = [
    ['అనుమతి సంఖ్య / Permission No.', permNo, null],
    ['దరఖాస్తు సంఖ్య / Reference No.', record.referenceNumber, null],
    [isOrg ? 'సంస్థ పేరు / Organization' : 'దరఖాస్తుదారు పేరు / Applicant Name', a.organizationName || a.applicantName, a.organizationNameTe || a.applicantNameTe],
    isOrg
      ? ['ప్రతినిధి పేరు / Representative', a.applicantName, a.applicantNameTe]
      : [`తండ్రి / సంరక్షకుల పేరు / ${a.guardianRelation || 'Guardian'}`, a.guardianName, a.guardianNameTe],
    ['ఆధార్ & మొబైల్ / Aadhaar & Mobile', `${a.aadhaarNumber || a.aadhaarMasked || 'Verified'}  |  ${a.mobileNumber || '—'}`, null],
    ['చిరునామా / Address', a.address, a.addressTe],
    ['ప్రకటన రకం & మెటీరియల్', `${b.adType || ''} • ${b.bannerMaterial || ''}`, null],
    ['సైజు & సంఖ్య / Dimensions & Count', `${b.widthFt} x ${b.heightFt} ft • ${b.bannerCount || 1} banner(s) (${b.totalAreaSqFt || ''} Sq.Ft)`, null],
    ['అనుమతించబడిన స్థలం / Approved Location', b.approvedLocation || b.proposedLocation, b.approvedLocationTe || b.proposedLocationTe],
    ['ప్రదర్శన కాలపరిమితి / Display Period', `${b.fromDate || ''} నుండి ${b.toDate || ''} (${b.totalDays || 1} రోజులు)`, null],
    ['నగదు రసీదు & పన్ను / Cash Receipt & Fee', `${fee.receiptNumber || '—'}  |  Rs. ${Number(fee.feeAmount || 0).toFixed(2)} (Cash)`, null],
    ['పరిశీలన & అనుమతి / Verified & Approved', `Level-1 Verifier ID: ${fee.collectedByEmployeeId || 'Verified'}  |  Secretary ID: ${sec.actedByEmployeeId || 'Secretary'}`, null],
  ];

  const html = `<!doctype html>
<html lang="te">
<head>
  <meta charset="utf-8" />
  <title>${escHtml(permNo)} — GP Permission Slip</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700;800&family=Plus+Jakarta+Sans:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4 portrait; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: 'Plus Jakarta Sans', 'Noto Sans Telugu', sans-serif; color: #0f172a; margin: 0; padding: 14px; background: #f8fafc; }
    .page { max-width: 790px; margin: 0 auto; background: #fff; padding: 20px 24px; border: 1.5px solid #166534; }
    .hdr { text-align: center; border-bottom: 2px solid #166534; padding-bottom: 10px; margin-bottom: 12px; }
    .hdr .top { font-size: 11px; font-weight: 800; color: #166534; text-transform: uppercase; letter-spacing: 0.04em; }
    .hdr h1 { margin: 4px 0 2px; font-size: 16.5px; color: #0f172a; }
    .hdr .sub { font-size: 13px; font-weight: 700; color: #166534; }
    .hdr .loc { margin-top: 4px; font-size: 11.5px; font-weight: 600; color: #334155; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 14px; }
    td { border: 1px solid #94a3b8; padding: 6px 9px; vertical-align: top; }
    td.lbl { width: 34%; background: #f8fafc; font-weight: 700; color: #1e293b; }
    td.val { font-weight: 600; color: #0f172a; }
    .te { color: #166534; margin-top: 2px; font-weight: 600; }
    .bottom { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; margin-top: 14px; padding-top: 10px; border-top: 1px dashed #94a3b8; }
    .qrbox { display: flex; align-items: center; gap: 10px; font-size: 10px; color: #334155; max-width: 60%; }
    .sig { text-align: center; font-size: 11.5px; font-weight: 700; color: #0f172a; min-width: 200px; }
    .sig-line { height: 42px; border-bottom: 1px solid #334155; margin-bottom: 4px; }
    .btn { margin-top: 14px; background: #166534; color: #fff; border: none; border-radius: 8px; padding: 9px 18px; font-weight: 700; cursor: pointer; }
    @media print { body { background: #fff; padding: 0; } .no-print { display: none !important; } }
  </style>
</head>
<body>
  <div class="page">
    <div class="hdr">
      <div class="top">Mana Ooru (మన ఊరు) • Grama Sachivalayam • Govt. of Andhra Pradesh</div>
      <h1>గ్రామ పంచాయతీ బ్యానర్ / ప్రకటన ప్రదర్శన అనుమతి పత్రం</h1>
      <div class="sub">Gram Panchayat Advertisement / Banner Display Permission Letter</div>
      <div class="loc">${escHtml(pTe)}${pTe && pEn ? ' | ' : ''}${escHtml(pEn)}</div>
    </div>
    <table><tbody>${buildRowsHtml(rows)}</tbody></table>
    <div class="bottom">
      <div class="qrbox">
        ${qrDataUrl ? `<img src="${qrDataUrl}" width="84" height="84" alt="QR Verification" />` : ''}
        <div>
          <strong>Verified in Mana Ooru Portal</strong><br/>
          Permission No: <strong>${escHtml(permNo)}</strong><br/>
          Physical signature of Panchayat Secretary is mandatory for ground-level validation. Banner must be removed promptly after the permitted end date.
        </div>
      </div>
      <div class="sig">
        <div class="sig-line"></div>
        <div>Panchayat Secretary</div>
        <div style="font-size:10px;color:#475569;">(Physical Signature &amp; Official Seal)</div>
      </div>
    </div>
    <div class="no-print" style="text-align:center">
      <button class="btn" onclick="window.print()">Print / Save Official Permission Slip PDF</button>
    </div>
  </div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=860,height=900');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}

export function openAdvertisementRegisterPrint(items = [], employee = {}) {
  if (typeof window === 'undefined') return;
  const rowsHtml = (items || [])
    .map((item, idx) => {
      const a = item.applicantDetails || {};
      const b = item.bannerDetails || {};
      const f = item.feeDetails || {};
      return `<tr>
        <td>${idx + 1}</td>
        <td style="font-family:monospace">${escHtml(item.referenceNumber)}</td>
        <td>${escHtml(item.permissionNumber || 'Pending')}</td>
        <td>${escHtml(a.organizationName || a.applicantName || '—')}<br/><small>${escHtml(a.mobileNumber || '')}</small></td>
        <td>${escHtml(b.approvedLocation || b.proposedLocation || '—')}</td>
        <td>${escHtml(b.fromDate || '')} to ${escHtml(b.toDate || '')}</td>
        <td>${f.receiptNumber ? `${escHtml(f.receiptNumber)} (Rs.${f.feeAmount || 0})` : 'Pending'}</td>
        <td>${escHtml(item.applicationStatus || '')}</td>
      </tr>`;
    })
    .join('');

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>GP Advertisement Permission Register — Mana Ooru</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    body { font-family: 'Plus Jakarta Sans', sans-serif; color: #0f172a; margin: 0; padding: 14px; }
    h1 { margin: 0 0 4px; font-size: 16px; color: #166534; }
    p { margin: 0 0 12px; font-size: 11px; color: #475569; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    th { background: #14532D; color: #fff; }
    @media print { .no-print { display: none !important; } }
  </style>
</head>
<body>
  <h1>Gram Panchayat Advertisement / Banner Display Register</h1>
  <p>Office: ${escHtml(employee?.villageId || employee?.panchayatId || 'Gram Panchayat')} • Generated: ${escHtml(fmtDate(new Date().toISOString()))} • Records: ${items.length}</p>
  <table>
    <thead><tr><th>#</th><th>Ref No</th><th>Permission No</th><th>Applicant / Mobile</th><th>Center</th><th>Dates</th><th>Cash Receipt</th><th>Status</th></tr></thead>
    <tbody>${rowsHtml || '<tr><td colspan="8">No records</td></tr>'}</tbody>
  </table>
  <div class="no-print" style="margin-top:12px;"><button onclick="window.print()" style="background:#166534;color:#fff;border:none;padding:8px 14px;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save as PDF</button></div>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=1020,height=720');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
