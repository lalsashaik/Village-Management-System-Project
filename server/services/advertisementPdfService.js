import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { serverConfig } from '../config/env.js';

const execFileAsync = promisify(execFile);

const TELUGU_PDF_FONT_LINK =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=Mandali&family=Ramabhadra&display=swap" rel="stylesheet">';

function escapeHtml(raw) {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateIN(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function getLogoDataUri() {
  const logoPath = path.join(serverConfig.projectRoot, 'src', 'assets', 'images', 'aplogo.png');
  if (!fs.existsSync(logoPath)) return '';
  try {
    const b64 = fs.readFileSync(logoPath).toString('base64');
    return `data:image/png;base64,${b64}`;
  } catch {
    return '';
  }
}

function findHeadlessBrowserPath() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter(Boolean);

  return candidates.find((p) => fs.existsSync(p)) || null;
}

async function renderHtmlToPdfBuffer(htmlContent) {
  const browserPath = findHeadlessBrowserPath();
  if (!browserPath) return null;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'vms-ad-pdf-'));
  const htmlFile = path.join(tmpDir, 'doc.html');
  const pdfFile = path.join(tmpDir, 'doc.pdf');
  const userDataDir = path.join(tmpDir, 'ud');
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(htmlFile, htmlContent, 'utf8');

  const fileUrl = `file:///${htmlFile.replace(/\\/g, '/')}`;

  try {
    await execFileAsync(
      browserPath,
      [
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        `--user-data-dir=${userDataDir}`,
        '--no-pdf-header-footer',
        `--print-to-pdf=${pdfFile}`,
        fileUrl,
      ],
      { timeout: 25000 }
    );
    if (fs.existsSync(pdfFile)) {
      return fs.readFileSync(pdfFile);
    }
    return null;
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

function pickBiText(te, en) {
  const t = String(te || '').trim();
  const e = String(en || '').trim();
  if (t && e && t.toLowerCase() !== e.toLowerCase()) {
    return `${t} (${e})`;
  }
  return t || e || '—';
}

function pickTePrimary(te, en) {
  return String(te || '').trim() || String(en || '').trim() || '—';
}

function formatDistrictTe(te, en) {
  const base = pickTePrimary(te, en);
  if (base === '—') return base;
  return base.replace(/జిల్లా/g, '').trim();
}

const AD_TYPE_TE = {
  commercial: 'వ్యాపార ప్రకటన',
  personal: 'వ్యక్తిగత/శుభాకాంక్షలు',
  social_service: 'సామాజిక సేవ (ఉచితం)',
};

const MATERIAL_TE = {
  cloth: 'బట్ట (Cloth)',
  biodegradable: 'బయో-డిగ్రేడబుల్',
  other: 'ఇతర మెటీరియల్',
};

const REMOVAL_TE = {
  active: 'ప్రదర్శనలో ఉంది',
  removed_on_time: 'సమయానికి తొలగించబడింది',
  removed_late: 'ఆలస్యంగా తొలగించబడింది',
  removed_by_panchayat: 'పంచాయతీ తొలగించింది',
};

const GUARDIAN_RELATION_TE = {
  'S/o': 'తండ్రి',
  'D/o': 'తండ్రి',
  'W/o': 'భర్త',
  'C/o': 'సంరక్షకులు',
};

function formatApplicantHeaderTe(appInfo = {}) {
  const isOrg = appInfo.applicantCategory === 'organization';
  const repName = pickTePrimary(appInfo.applicantNameTe, appInfo.applicantName);
  if (isOrg && appInfo.organizationName) {
    const orgName = pickTePrimary(appInfo.organizationNameTe, appInfo.organizationName);
    const desig = appInfo.organizationDesignation ? `, ${appInfo.organizationDesignation}` : '';
    return `${orgName} (ప్రతినిధి: ${repName}${desig})`;
  }
  if (appInfo.guardianName) {
    const relLabel = GUARDIAN_RELATION_TE[appInfo.guardianRelation] || appInfo.guardianRelation || 'తండ్రి/సంరక్షకులు';
    const guardName = pickTePrimary(appInfo.guardianNameTe, appInfo.guardianName);
    return `${repName} (${relLabel}: ${guardName})`;
  }
  return repName;
}

function getIndividualFieldParts(appInfo = {}) {
  const isOrg = appInfo.applicantCategory === 'organization';
  const applicantOnly = pickTePrimary(appInfo.applicantNameTe, appInfo.applicantName);
  const orgOnly = isOrg && appInfo.organizationName
    ? pickTePrimary(appInfo.organizationNameTe, appInfo.organizationName)
    : '';
  const relLabelMap = {
    'S/o': 'తండ్రి పేరు (Father Name)',
    'D/o': 'తండ్రి పేరు (Father Name)',
    'W/o': 'భర్త పేరు (Husband Name)',
    'C/o': 'సంరక్షకుని పేరు (Guardian Name)',
  };
  const primaryLabel = isOrg ? 'ప్రతినిధి పేరు (Representative Name)' : 'దరఖాస్తుదారుని పేరు (Applicant Name)';
  const secondColLabel = isOrg
    ? 'సంస్థ పేరు (Organization Name)'
    : relLabelMap[appInfo.guardianRelation] || 'తండ్రి / సంరక్షకుని పేరు';
  const secondColValue = isOrg
    ? orgOnly || '—'
    : appInfo.guardianName
    ? pickTePrimary(appInfo.guardianNameTe, appInfo.guardianName)
    : '—';

  return {
    isOrg,
    applicantOnly,
    orgOnly,
    primaryLabel,
    secondColLabel,
    secondColValue,
  };
}

function buildPartyGridRowsHtml(appInfo = {}, { includeCategory = true, fallbackRightLabel = '', fallbackRightVal = '' } = {}) {
  const { isOrg, applicantOnly, orgOnly, secondColLabel, secondColValue } = getIndividualFieldParts(appInfo);
  if (isOrg) {
    const desig = appInfo.organizationDesignation;
    return `
      ${includeCategory ? `<tr><th>దరఖాస్తుదారుని రకం</th><td><strong>సంస్థ / దుకాణం / సంఘం</strong></td><th>సంస్థ పేరు</th><td><strong>${escapeHtml(orgOnly || '—')}</strong></td></tr>` : `<tr><th>సంస్థ పేరు</th><td colspan="3"><strong>${escapeHtml(orgOnly || '—')}</strong></td></tr>`}
      <tr><th>ప్రతినిధి పేరు</th><td${desig || fallbackRightLabel ? '' : ' colspan="3"'}><strong>${escapeHtml(applicantOnly)}</strong></td>${desig ? `<th>ప్రతినిధి హోదా</th><td>${escapeHtml(desig)}</td>` : fallbackRightLabel ? `<th>${escapeHtml(fallbackRightLabel)}</th><td>${escapeHtml(fallbackRightVal)}</td>` : ''}</tr>
    `;
  }
  return `
    ${includeCategory ? `<tr><th>దరఖాస్తుదారుని రకం</th><td${fallbackRightLabel ? '' : ' colspan="3"'}><strong>వ్యక్తిగత దరఖాస్తు</strong></td>${fallbackRightLabel ? `<th>${escapeHtml(fallbackRightLabel)}</th><td>${escapeHtml(fallbackRightVal)}</td>` : ''}</tr>` : ''}
    <tr><th>దరఖాస్తుదారుని పేరు</th><td><strong>${escapeHtml(applicantOnly)}</strong></td><th>${escapeHtml(secondColLabel)}</th><td><strong>${escapeHtml(secondColValue)}</strong></td></tr>
  `;
}

function buildOptionalPairRowHtml(labelA, valA, labelB, valB) {
  if (valA && valB) {
    return `<tr><th>${escapeHtml(labelA)}</th><td>${escapeHtml(valA)}</td><th>${escapeHtml(labelB)}</th><td>${escapeHtml(valB)}</td></tr>`;
  }
  if (valA) {
    return `<tr><th>${escapeHtml(labelA)}</th><td colspan="3">${escapeHtml(valA)}</td></tr>`;
  }
  if (valB) {
    return `<tr><th>${escapeHtml(labelB)}</th><td colspan="3">${escapeHtml(valB)}</td></tr>`;
  }
  return '';
}

function buildApplicationSectionHtml(application, { compact = false } = {}) {
  const p = application?.panchayatDetails || {};
  const appInfo = application?.applicantDetails || {};
  const banner = application?.bannerDetails || {};

  const pNameTe = pickTePrimary(p.panchayatNameTe, p.panchayatName);
  const mNameTe = pickTePrimary(p.mandalNameTe, p.mandalName);
  const dNameTe = formatDistrictTe(p.districtNameTe, p.districtName);

  const { isOrg, applicantOnly, orgOnly } = getIndividualFieldParts(appInfo);
  const signDisplay = isOrg && orgOnly ? `${orgOnly} (${applicantOnly})` : applicantOnly;
  const addressDisplay = pickTePrimary(appInfo.addressTe, appInfo.address);
  const locationDisplay = pickTePrimary(banner.proposedLocationTe, banner.proposedLocation);
  const purposeDisplay = banner.purposeNote
    ? pickTePrimary(banner.purposeNoteTe, banner.purposeNote)
    : '';
  const materialNoteDisplay = banner.otherMaterialNote
    ? ` (${pickTePrimary(banner.otherMaterialNoteTe, banner.otherMaterialNote)})`
    : '';

  const adTypeText = AD_TYPE_TE[banner.adType] || banner.adType || '—';
  const materialText = `${MATERIAL_TE[banner.bannerMaterial] || banner.bannerMaterial || '—'}${materialNoteDisplay}`;
  const aadhaarDisplay = appInfo.aadhaarNumber
    ? `XXXX-XXXX-${String(appInfo.aadhaarNumber).slice(-4)}`
    : '';
  const sourceText = application?.sourceChannel === 'panchayat_office' ? 'పంచాయతీ కార్యాలయం' : 'మన ఊరు పోర్టల్';

  return `
    <div class="app-main">
      <div class="doc-head ${compact ? 'doc-head-compact' : ''}">
        <div class="gov-kicker">ఆంధ్రప్రదేశ్ ప్రభుత్వం &bull; పంచాయతీ రాజ్ మరియు గ్రామీణాభివృద్ధి శాఖ</div>
        <div class="gp-title">గ్రామ పంచాయతీ కార్యాలయం, ${escapeHtml(pNameTe)}</div>
        <div class="gp-sub">${escapeHtml(mNameTe)} మండలం &bull; ${escapeHtml(dNameTe)} జిల్లా</div>
        <div class="doc-badge">బ్యానర్ / ప్రకటన ప్రదర్శన అనుమతి దరఖాస్తు (APPLICATION FORM)</div>
      </div>

      <div class="meta-bar">
        <div><strong>దరఖాస్తు సంఖ్య (Ref No.):</strong> <span class="mono-id">${escapeHtml(application?.referenceNumber || '—')}</span></div>
        <div><strong>దరఖాస్తు తేదీ:</strong> <strong>${escapeHtml(formatDateIN(application?.timestamps?.createdAt))}</strong></div>
      </div>

      <div class="address-to">
        <div><strong>ప్రతిపాదన (To):</strong> గ్రామ పంచాయతీ కార్యదర్శి గారికి, ${escapeHtml(pNameTe)} గ్రామ పంచాయతీ.</div>
        <div><strong>విషయం (Subject):</strong> ${escapeHtml(pNameTe)} గ్రామ పరిధిలో ${escapeHtml(materialText)} బ్యానర్ ప్రదర్శనకు అనుమతి మంజూరు చేయుట గురించి.</div>
      </div>

      <table class="info-table ${compact ? 'info-table-compact' : ''}">
        ${buildPartyGridRowsHtml(appInfo, {
          includeCategory: true,
          fallbackRightLabel: 'సమర్పణ మాధ్యమం',
          fallbackRightVal: sourceText,
        })}
        <tr><th>పూర్తి చిరునామా</th><td colspan="3">${escapeHtml(addressDisplay)}</td></tr>
        <tr>
          <th>ఫోన్ నంబర్</th><td><strong>${escapeHtml(appInfo.mobileNumber || '—')}</strong></td>
          <th>ఆధార్ నంబర్</th><td><strong>${escapeHtml(aadhaarDisplay || '—')}</strong></td>
        </tr>
        ${buildOptionalPairRowHtml('ఇమెయిల్ ఐడి', appInfo.email || '', 'ప్రకటన ఉద్దేశ్యం', purposeDisplay)}
        <tr>
          <th>ప్రకటన రకం</th><td><strong>${escapeHtml(adTypeText)}</strong></td>
          <th>బ్యానర్ మెటీరియల్</th><td><strong>${escapeHtml(materialText)}</strong></td>
        </tr>
        <tr>
          <th>బ్యానర్ పరిమాణం</th><td><strong>${escapeHtml(banner.widthFt)} &times; ${escapeHtml(banner.heightFt)}</strong> అడుగులు</td>
          <th>బ్యానర్ల సంఖ్య</th><td><strong>${escapeHtml(banner.bannerCount || 1)}</strong> బ్యానర్/లు</td>
        </tr>
        <tr>
          <th>మొత్తం విస్తీర్ణం</th><td><strong>${escapeHtml(banner.totalAreaSqFt)} చ.అ.</strong></td>
          <th>ప్రతిపాదిత ప్రదేశం</th><td><strong>${escapeHtml(locationDisplay)}</strong></td>
        </tr>
        <tr>
          <th>ప్రారంభ తేదీ</th><td><strong>${escapeHtml(formatDateIN(banner.fromDate))}</strong></td>
          <th>ముగింపు తేదీ</th><td><strong>${escapeHtml(formatDateIN(banner.toDate))}</strong></td>
        </tr>
        <tr>
          <th>మొత్తం రోజులు</th><td colspan="3"><strong>${escapeHtml(banner.totalDays)} రోజులు</strong></td>
        </tr>
      </table>

      <div class="undertaking-box ${compact ? 'undertaking-compact' : ''}">
        <strong>ధృవీకరణ (Undertaking):</strong> గ్రామ పంచాయతీ నిబంధనలకు లోబడి ట్రాఫిక్ మరియు విద్యుత్ స్తంభాలకు ఆటంకం కలిగించకుండా ప్లాస్టిక్ రహిత బ్యానర్ ఏర్పాటు చేస్తామని, అనుమతి సంఖ్య &amp; ముగింపు తేదీని బ్యానర్‌పై స్పష్టంగా ముద్రిస్తామని మరియు గడువు ముగిసిన 24 గంటలలోపు మా స్వంత ఖర్చులతో బ్యానర్ తొలగిస్తామని హామీ ఇస్తున్నాము.
      </div>
    </div>

    <div class="sig-row">
      <div class="sig-left">తేదీ: <strong>${escapeHtml(formatDateIN(application?.timestamps?.createdAt))}</strong></div>
      <div class="sig-right">
        <div class="sig-name">${escapeHtml(signDisplay)}</div>
        <div class="sig-cap">${isOrg ? 'సంస్థ ప్రతినిధి సంతకం' : 'దరఖాస్తుదారుని సంతకం'}</div>
      </div>
    </div>
  `;
}

/**
 * Submitted Application / Acknowledgement PDF — uses the full A4 page cleanly
 * with structured informative fields, track QR code, and Panchayat instructions.
 */
export async function generateAdApplicationAckPdfBuffer({ application }) {
  const trackUrl = `${serverConfig.frontendOrigin.replace(/\/$/, '')}/public/services?tab=track&ref=${encodeURIComponent(
    application?.referenceNumber || ''
  )}`;
  const qrDataUri = await QRCode.toDataURL(trackUrl, { width: 84, margin: 0 });

  const html = `<!doctype html>
<html lang="te">
<head>
<meta charset="utf-8">
${TELUGU_PDF_FONT_LINK}
<style>
  @page { size: A4 portrait; margin: 9mm 11mm; }
  html, body { height: 277mm; margin: 0; padding: 0; font-family: "Mandali", "Noto Sans Telugu", "Nirmala UI", "Segoe UI", sans-serif; color: #0F172A; font-size: 11.2px; line-height: 1.5; }
  .sheet { height: 277mm; box-sizing: border-box; border: 1.5px solid #334155; border-top: 4px solid #0F172A; padding: 14px 18px; display: flex; flex-direction: column; justify-content: space-between; }
  .app-main { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: space-between; }
  .doc-head { text-align: center; border-bottom: 1.5px solid #334155; padding-bottom: 9px; margin-bottom: 10px; }
  .gov-kicker { font-size: 9.5px; font-weight: 700; color: #475569; letter-spacing: 0.3px; }
  .gp-title { font-family: "Ramabhadra", "Mandali", "Nirmala UI", sans-serif; font-size: 17px; font-weight: 700; color: #0F172A; margin-top: 2px; }
  .gp-sub { font-size: 12px; font-weight: 700; color: #334155; margin-top: 2px; }
  .doc-badge { display: inline-block; margin-top: 7px; padding: 4px 14px; border: 1px solid #0F172A; background: #F8FAFC; font-size: 11.5px; font-weight: 800; letter-spacing: 0.3px; }
  .meta-bar { display: flex; justify-content: space-between; align-items: center; background: #F8FAFC; border: 1px solid #CBD5E1; padding: 8px 12px; font-size: 11px; margin-bottom: 10px; }
  .mono-id { font-family: Consolas, monospace; font-weight: 800; color: #0F172A; }
  .address-to { font-size: 11px; line-height: 1.6; margin-bottom: 10px; }
  .address-to div { margin-bottom: 4px; }
  .info-table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  .info-table th, .info-table td { border: 1px solid #CBD5E1; padding: 7.5px 10px; text-align: left; vertical-align: top; font-size: 10.5px; line-height: 1.45; }
  .info-table th { width: 21%; background: #F8FAFC; font-weight: 700; color: #334155; }
  .info-table td { width: 29%; }
  .undertaking-box { border-left: 3.5px solid #334155; background: #F8FAFC; padding: 10px 12px; font-size: 10.4px; line-height: 1.55; margin-bottom: 14px; }
  .sig-row { display: flex; justify-content: space-between; align-items: flex-end; font-size: 10.6px; padding-top: 8px; }
  .sig-left { color: #475569; font-size: 10px; }
  .sig-right { text-align: center; min-width: 220px; }
  .sig-name { font-weight: 700; border-bottom: 1px dashed #64748B; padding-bottom: 4px; margin-bottom: 3px; }
  .sig-cap { font-size: 10px; font-weight: 700; color: #334155; }
  .ack-foot { display: flex; justify-content: space-between; align-items: center; border-top: 1.5px solid #CBD5E1; margin-top: 14px; padding-top: 12px; gap: 14px; }
  .ack-note { font-size: 10px; color: #1E293B; line-height: 1.55; flex: 1; background: #F0FDF4; border: 1px solid #BBF7D0; padding: 9px 12px; }
  .qr-sm { width: 68px; height: 68px; border: 1px solid #CBD5E1; padding: 2px; background: #fff; }
</style>
</head>
<body>
  <div class="sheet">
    ${buildApplicationSectionHtml(application, { compact: false })}
    <div class="ack-foot">
      <div class="ack-note">
        <strong>దరఖాస్తుదారునికి ముఖ్య గమనిక (Citizen Acknowledgement Instructions):</strong><br/>
        1. ఈ దరఖాస్తు సంఖ్యతో గ్రామ పంచాయతీ లెవెల్-1 వెరిఫైయర్ కౌంటర్‌లో నగదు పన్ను రుసుము చెల్లించి అధికారిక నగదు రసీదు పొందగలరు.<br/>
        2. పంచాయతీ కార్యదర్శి అనుమతి మంజూరు చేసిన పిదప, భౌతిక సంతకం మరియు ముద్రతో కూడిన <strong>అనుమతి పత్రం (Permission Slip)</strong> గ్రామ పంచాయతీ కార్యాలయం నుండి మాత్రమే పొందగలరు (పబ్లిక్ పోర్టల్‌లో డౌన్‌లోడ్ సౌకర్యం ఉండదు).
      </div>
      <div style="text-align:center;">
        <img src="${qrDataUri}" class="qr-sm" alt="Track QR"/>
        <div style="font-size:8px;font-weight:800;color:#334155;margin-top:2px;">TRACK IN MANA OORU</div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const buf = await renderHtmlToPdfBuffer(html);
  if (buf) return buf;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(14).text(`Banner Display Application Acknowledgement: ${application?.referenceNumber}`);
    doc.moveDown().fontSize(11).text(`Applicant: ${application?.applicantDetails?.applicantName || '-'}`);
    doc.text(`Location: ${application?.bannerDetails?.proposedLocation || '-'}`);
    doc.end();
  });
}

/**
 * Verifier Cash Receipt PDF (Auto-generated Receipt ID at Verifier Stage).
 */
export async function generateAdCashReceiptPdfBuffer({ application }) {
  const p = application?.panchayatDetails || {};
  const appInfo = application?.applicantDetails || {};
  const banner = application?.bannerDetails || {};
  const fee = application?.feeDetails || {};

  const pNameTe = pickTePrimary(p.panchayatNameTe, p.panchayatName);
  const mNameTe = pickTePrimary(p.mandalNameTe, p.mandalName);
  const dNameTe = formatDistrictTe(p.districtNameTe, p.districtName);
  const centerDisplay = pickTePrimary(
    banner.approvedLocationTe || banner.proposedLocationTe,
    banner.approvedLocation || banner.proposedLocation
  );
  const addressDisplay = pickTePrimary(appInfo.addressTe, appInfo.address);
  const materialDisplay = `${MATERIAL_TE[banner.bannerMaterial] || banner.bannerMaterial || '—'}${
    banner.otherMaterialNote ? ` (${pickTePrimary(banner.otherMaterialNoteTe, banner.otherMaterialNote)})` : ''
  }`;

  const trackUrl = `${serverConfig.frontendOrigin.replace(/\/$/, '')}/public/services?tab=track&ref=${encodeURIComponent(
    application?.referenceNumber || ''
  )}`;
  const qrDataUri = await QRCode.toDataURL(trackUrl, { width: 84, margin: 0 });
  const logoUri = getLogoDataUri();

  const html = `<!doctype html>
<html lang="te">
<head>
<meta charset="utf-8">
${TELUGU_PDF_FONT_LINK}
<style>
  @page { size: A4 portrait; margin: 12mm; }
  body { font-family: "Mandali", "Noto Sans Telugu", "Nirmala UI", "Segoe UI", sans-serif; color: #0F172A; font-size: 11px; margin: 0; }
  .card { border: 2px solid #166534; padding: 16px 20px; border-radius: 8px; }
  .head { text-align: center; border-bottom: 1.5px solid #CBD5E1; padding-bottom: 9px; margin-bottom: 12px; }
  .head img { height: 42px; margin-bottom: 3px; }
  .head h1 { font-family: "Ramabhadra", "Mandali", "Nirmala UI", sans-serif; margin: 2px 0; font-size: 16px; color: #0F172A; }
  .head p { margin: 2px 0; font-size: 11.2px; color: #475569; }
  .banner { background: #166534; color: #fff; text-align: center; font-weight: 800; padding: 6.5px; border-radius: 5px; font-size: 12.8px; margin-bottom: 12px; }
  .grid { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
  .grid th, .grid td { border: 1px solid #CBD5E1; padding: 6.5px 9px; text-align: left; vertical-align: top; font-size: 10.4px; line-height: 1.4; }
  .grid th { width: 21%; font-weight: 700; background: #F8FAFC; color: #334155; }
  .grid td { width: 29%; }
  .amt-box { border: 1.5px solid #166534; background: #ECFDF5; padding: 10px 14px; border-radius: 6px; font-size: 12.8px; font-weight: 800; color: #14532D; margin-bottom: 14px; }
  .foot { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 18px; }
  .qr { width: 76px; height: 76px; border: 1px solid #E2E8F0; padding: 2px; }
  .sig { text-align: center; min-width: 220px; }
  .sig .line { border-top: 1px dashed #334155; padding-top: 5px; margin-top: 30px; font-weight: 700; }
</style>
</head>
<body>
  <div class="card">
    <div class="head">
      ${logoUri ? `<img src="${logoUri}" alt="AP"/>` : ''}
      <h1>గ్రామ పంచాయతీ కార్యాలయం, ${escapeHtml(pNameTe)}</h1>
      <p>మండలం: ${escapeHtml(mNameTe)} | జిల్లా: ${escapeHtml(dNameTe)} | ఆంధ్రప్రదేశ్ ప్రభుత్వం</p>
    </div>
    <div class="banner">బ్యానర్ ప్రకటన రుసుము నగదు వసూలు రసీదు (OFFICIAL CASH RECEIPT)</div>
    <table class="grid">
      <tr>
        <th>రసీదు సంఖ్య (Receipt ID)</th><td><strong>${escapeHtml(fee.receiptNumber || '—')}</strong></td>
        <th>దరఖాస్తు సంఖ్య (Ref No.)</th><td><strong>${escapeHtml(application?.referenceNumber || '—')}</strong></td>
      </tr>
      <tr>
        <th>చెల్లింపు తేదీ</th><td>${escapeHtml(formatDateIN(fee.paymentDate))}</td>
        <th>చెల్లింపు విధానం</th><td><strong>నగదు (${escapeHtml(fee.paymentMode || 'Cash')})</strong></td>
      </tr>
      ${buildPartyGridRowsHtml(appInfo, {
        includeCategory: true,
        fallbackRightLabel: 'ప్రకటన రకం',
        fallbackRightVal: AD_TYPE_TE[banner.adType] || banner.adType,
      })}
      <tr>
        <th>ఫోన్ నంబర్</th><td><strong>${escapeHtml(appInfo.mobileNumber || '—')}</strong></td>
        <th>బ్యానర్ మెటీరియల్</th><td>${escapeHtml(materialDisplay)}</td>
      </tr>
      <tr><th>పూర్తి చిరునామా</th><td colspan="3">${escapeHtml(addressDisplay)}</td></tr>
      <tr>
        <th>బ్యానర్ పరిమాణం</th><td>${escapeHtml(banner.widthFt)} &times; ${escapeHtml(banner.heightFt)} అడుగులు</td>
        <th>బ్యానర్ల సంఖ్య</th><td>${escapeHtml(banner.bannerCount || 1)} బ్యానర్/లు</td>
      </tr>
      <tr>
        <th>మొత్తం విస్తీర్ణం</th><td>${escapeHtml(banner.totalAreaSqFt)} చ.అ.</td>
        <th>అనుమతించిన ప్రదేశం</th><td><strong>${escapeHtml(centerDisplay)}</strong></td>
      </tr>
      <tr>
        <th>ప్రారంభ తేదీ</th><td>${escapeHtml(formatDateIN(banner.fromDate))}</td>
        <th>ముగింపు తేదీ</th><td>${escapeHtml(formatDateIN(banner.toDate))}</td>
      </tr>
      <tr>
        <th>మొత్తం రోజులు</th><td>${escapeHtml(banner.totalDays)} రోజులు</td>
        <th>రుసుము స్థితి</th><td><strong>${fee.paymentStatus === 'exempt_free' ? 'ఉచితం (సామాజిక సేవ)' : 'నగదు స్వీకరించబడినది'}</strong></td>
      </tr>
    </table>
    <div class="amt-box">
      వసూలు చేసిన మొత్తం నగదు రుసుము: Rs. ${escapeHtml(Number(fee.feeAmount || 0).toFixed(2))}/- &nbsp; (${fee.paymentStatus === 'exempt_free' ? 'సామాజిక సేవ - ఉచితం' : 'నగదు స్వీకరించబడినది'})
    </div>
    <div class="foot">
      <div><img src="${qrDataUri}" class="qr" alt="QR"/><div style="font-size:9px;text-align:center;font-weight:700;">TRACK STATUS</div></div>
      <div class="sig">
        <div class="line">అధికారిక సంతకం &amp; కార్యాలయ ముద్ర<br/><span style="font-weight:400;font-size:10px;">${escapeHtml(pNameTe)} గ్రామ పంచాయతీ</span></div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const buf = await renderHtmlToPdfBuffer(html);
  if (buf) return buf;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(14).text(`Cash Receipt: ${fee.receiptNumber || '-'}`);
    doc.moveDown().fontSize(11).text(`Application: ${application?.referenceNumber} | Cash Amount: Rs. ${fee.feeAmount || 0}`);
    doc.end();
  });
}

/**
 * Combined Official Application Record + GP Permission Slip (A4 Executive Layout)
 * with QR verification and Secretary Physical Signature & Seal block.
 */
export async function generateAdPermissionSlipPdfBuffer({ application }) {
  const permissionNumber =
    application?.permissionNumber || application?.certificateDetails?.permissionNumber || application?.referenceNumber;

  const verifyUrl = `${serverConfig.frontendOrigin.replace(/\/$/, '')}/public/services?tab=verify&verify=${encodeURIComponent(
    permissionNumber
  )}`;
  const qrDataUri = await QRCode.toDataURL(verifyUrl, { width: 84, margin: 0 });

  const p = application?.panchayatDetails || {};
  const appInfo = application?.applicantDetails || {};
  const banner = application?.bannerDetails || {};
  const fee = application?.feeDetails || {};
  const ver = application?.verificationDetails || {};
  const sec = application?.approvalDetails || {};

  const pNameTe = pickTePrimary(p.panchayatNameTe, p.panchayatName);
  const mNameTe = pickTePrimary(p.mandalNameTe, p.mandalName);
  const dNameTe = formatDistrictTe(p.districtNameTe, p.districtName);

  const { isOrg } = getIndividualFieldParts(appInfo);
  const applicantDisplay = formatApplicantHeaderTe(appInfo);
  const centerDisplay = pickTePrimary(
    banner.approvedLocationTe || banner.proposedLocationTe,
    banner.approvedLocation || banner.proposedLocation
  );
  const materialDisplay = `${MATERIAL_TE[banner.bannerMaterial] || banner.bannerMaterial || '—'}${
    banner.otherMaterialNote ? ` (${pickTePrimary(banner.otherMaterialNoteTe, banner.otherMaterialNote)})` : ''
  }`;
  const isFree = banner.adType === 'social_service' || fee.paymentStatus === 'exempt_free';
  const feeAmountStr = isFree ? '₹ 0/- (ఉచితం)' : `₹ ${Number(fee.feeAmount || 0).toFixed(2)}/-`;
  const feeModeStr = isFree ? 'సామాజిక సేవ (ఉచితం)' : `నగదు (${fee.paymentMode || 'Cash'})`;
  const receiptIdStr = isFree ? 'FREE-SOCIAL' : (fee.receiptNumber || '—');
  const receiptDateStr = isFree ? formatDateIN(sec.permissionIssuedAt || sec.decidedAt) : formatDateIN(fee.paymentDate);
  const verifierIdStr = ver.verifierEmployeeId ? `User ID: ${ver.verifierEmployeeId}` : 'ధృవీకరించబడింది';
  const verifiedDateStr = ver.verifiedAt ? formatDateIN(ver.verifiedAt) : '—';

  const html = `<!doctype html>
<html lang="te">
<head>
<meta charset="utf-8">
${TELUGU_PDF_FONT_LINK}
<style>
  @page { size: A4 portrait; margin: 7mm 9mm; }
  html, body { height: 281mm; margin: 0; padding: 0; font-family: "Mandali", "Noto Sans Telugu", "Nirmala UI", "Segoe UI", sans-serif; color: #0F172A; font-size: 9.8px; line-height: 1.38; }
  .a4-sheet { height: 281mm; box-sizing: border-box; display: flex; flex-direction: column; justify-content: space-between; }

  .app-box { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: space-between; border: 1.2px solid #94A3B8; border-top: 3px solid #0F172A; padding: 8px 13px; }
  .app-main { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: space-between; }
  .doc-head-compact { text-align: center; border-bottom: 1.2px solid #334155; padding-bottom: 4px; margin-bottom: 5px; }
  .gov-kicker { font-size: 8.4px; font-weight: 700; color: #475569; }
  .gp-title { font-family: "Ramabhadra", "Mandali", "Nirmala UI", sans-serif; font-size: 13.5px; font-weight: 700; color: #0F172A; margin-top: 1px; }
  .gp-sub { font-size: 10px; font-weight: 700; color: #334155; }
  .doc-badge { display: inline-block; margin-top: 3px; padding: 2px 10px; border: 1px solid #334155; background: #F8FAFC; font-size: 9.8px; font-weight: 800; }
  .meta-bar { display: flex; justify-content: space-between; background: #F8FAFC; border: 1px solid #CBD5E1; padding: 4px 9px; font-size: 9.6px; margin-bottom: 5px; }
  .mono-id { font-family: Consolas, monospace; font-weight: 800; color: #0F172A; }
  .address-to { font-size: 9.6px; line-height: 1.42; margin-bottom: 5px; }
  .address-to div { margin-bottom: 2px; }
  .info-table { width: 100%; border-collapse: collapse; margin-bottom: 5px; }
  .info-table-compact th, .info-table-compact td { border: 1px solid #CBD5E1; padding: 3px 6.5px; text-align: left; vertical-align: top; font-size: 9px; line-height: 1.32; }
  .info-table th { width: 21%; background: #F8FAFC; font-weight: 700; color: #334155; }
  .info-table td { width: 29%; }
  .undertaking-compact { border-left: 3px solid #334155; background: #F8FAFC; padding: 4px 8px; font-size: 8.8px; line-height: 1.35; margin-bottom: 4px; }
  .sig-row { display: flex; justify-content: space-between; align-items: flex-end; font-size: 9.4px; }
  .sig-left { color: #475569; font-size: 8.8px; }
  .sig-right { text-align: center; min-width: 195px; }
  .sig-name { font-weight: 700; border-bottom: 1px dashed #64748B; padding-bottom: 2px; margin-bottom: 2px; }
  .sig-cap { font-size: 8.8px; font-weight: 700; color: #334155; }

  .cut-line { text-align: center; font-size: 8.8px; font-weight: 700; color: #475569; margin: 7px 0; border-top: 1.2px dashed #64748B; line-height: 0.1; }
  .cut-line span { background: #ffffff; padding: 0 10px; }

  .perm-box { flex: 1 1 auto; display: flex; flex-direction: column; justify-content: space-between; border: 1.5px solid #0F172A; border-top: 3.5px solid #166534; padding: 9px 13px; }
  .perm-head { text-align: center; border-bottom: 1.2px solid #0F172A; padding-bottom: 4px; margin-bottom: 6px; }
  .perm-title { font-family: "Ramabhadra", "Mandali", "Nirmala UI", sans-serif; font-size: 14px; font-weight: 700; color: #0F172A; }
  .perm-badge { display: inline-block; margin-top: 3px; padding: 2.5px 12px; background: #166534; color: #ffffff; font-size: 10px; font-weight: 800; letter-spacing: 0.3px; }
  .perm-meta { display: flex; justify-content: space-between; align-items: center; background: #F0FDF4; border: 1px solid #86EFAC; padding: 5px 9px; font-size: 9.8px; margin-bottom: 6px; }
  .perm-intro { font-size: 9.8px; margin-bottom: 6px; line-height: 1.44; }
  .perm-table { width: 100%; border-collapse: collapse; margin-bottom: 5px; }
  .perm-table th, .perm-table td { border: 1px solid #94A3B8; padding: 3.5px 7px; font-size: 9.2px; text-align: left; line-height: 1.34; }
  .perm-table th { width: 21%; background: #F8FAFC; font-weight: 700; color: #1E293B; }
  .perm-table td { width: 29%; }
  .rules { font-size: 9.1px; line-height: 1.4; margin-bottom: 6px; }
  .rules ol { margin: 2px 0 0 16px; padding: 0; }
  .rules li { margin-bottom: 2px; }
  .validation-banner { border: 1px solid #F59E0B; border-left: 3.5px solid #B45309; background: #FFFBEB; padding: 5.5px 9px; font-size: 8.9px; line-height: 1.4; color: #78350F; margin-bottom: 6px; }
  .footer-sign { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 4px; }
  .qr-wrap { display: flex; align-items: center; gap: 8px; }
  .qr-main { width: 66px; height: 66px; border: 1px solid #CBD5E1; padding: 2px; background: #fff; }
  .qr-caption { font-size: 8.6px; color: #0F172A; line-height: 1.35; }
  .sec-sign-box { text-align: center; min-width: 240px; }
  .sec-physical-space { height: 34px; border-bottom: 1.2px dashed #334155; margin-bottom: 4px; }
  .sec-label { font-size: 9.8px; font-weight: 800; color: #0F172A; }
  .sec-sub { font-size: 8.6px; color: #475569; }
</style>
</head>
<body>
  <div class="a4-sheet">
    <div class="app-box">
      ${buildApplicationSectionHtml(application, { compact: true })}
    </div>

    <div class="cut-line"><span>✂ కార్యాలయ వినియోగం / అనుమతి పత్రం &mdash; ఇక్కడ కత్తిరించండి ✂</span></div>

    <div class="perm-box">
      <div>
        <div class="perm-head">
          <div class="gov-kicker">ఆంధ్రప్రదేశ్ ప్రభుత్వం &bull; గ్రామ పంచాయతీ ప్రొసీడింగ్స్ / అనుమతి ఉత్తర్వు</div>
          <div class="perm-title">గ్రామ పంచాయతీ కార్యాలయం, ${escapeHtml(pNameTe)}</div>
          <div class="gp-sub">${escapeHtml(mNameTe)} మండలం &bull; ${escapeHtml(dNameTe)} జిల్లా</div>
          <div class="perm-badge">బ్యానర్ ప్రదర్శన అనుమతి పత్రం (OFFICIAL PERMISSION SLIP)</div>
        </div>

        <div class="perm-meta">
          <div><strong>అనుమతి సంఖ్య (GP No.):</strong> <span class="mono-id">${escapeHtml(permissionNumber)}</span></div>
          <div><strong>దరఖాస్తు సంఖ్య:</strong> <span class="mono-id">${escapeHtml(application?.referenceNumber || '—')}</span></div>
          <div><strong>జారీ తేదీ:</strong> <strong>${escapeHtml(formatDateIN(sec.permissionIssuedAt || sec.decidedAt))}</strong></div>
        </div>

        <div class="perm-intro">
          <strong>అధికారిక ఉత్తర్వు:</strong> శ్రీ/శ్రీమతి/సంస్థ <strong>${escapeHtml(applicantDisplay)}</strong> గారు సమర్పించిన దరఖాస్తు మరియు నగదు రుసుము చెల్లింపును పరిశీలించిన పిదప, ${escapeHtml(pNameTe)} గ్రామ పంచాయతీ నిబంధనలకు లోబడి బ్యానర్ ప్రదర్శించుటకు ఈ క్రింది షరతులతో అనుమతి మంజూరు చేయడమైనది:
        </div>

        <table class="perm-table">
          ${buildPartyGridRowsHtml(appInfo, { includeCategory: true })}
          <tr>
            <th>అనుమతించబడిన ప్రదేశం</th><td><strong>${escapeHtml(centerDisplay)}</strong></td>
            <th>బ్యానర్ మెటీరియల్</th><td><strong>${escapeHtml(materialDisplay)}</strong></td>
          </tr>
          <tr>
            <th>బ్యానర్ పరిమాణం</th><td><strong>${escapeHtml(banner.widthFt)} &times; ${escapeHtml(banner.heightFt)}</strong> అడుగులు</td>
            <th>బ్యానర్ల సంఖ్య</th><td><strong>${escapeHtml(banner.bannerCount || 1)}</strong> బ్యానర్/లు</td>
          </tr>
          <tr>
            <th>మొత్తం విస్తీర్ణం</th><td><strong>${escapeHtml(banner.totalAreaSqFt)} చ.అ.</strong></td>
            <th>ప్రదర్శన కాలం</th><td><strong>${escapeHtml(banner.totalDays)} రోజులు</strong></td>
          </tr>
          <tr>
            <th>ప్రారంభ తేదీ</th><td><strong>${escapeHtml(formatDateIN(banner.fromDate))}</strong></td>
            <th>ముగింపు తేదీ</th><td><strong>${escapeHtml(formatDateIN(banner.toDate))}</strong></td>
          </tr>
          <tr>
            <th>చెల్లించిన రుసుము</th><td><strong>${escapeHtml(feeAmountStr)}</strong></td>
            <th>చెల్లింపు విధానం</th><td><strong>${escapeHtml(feeModeStr)}</strong></td>
          </tr>
          <tr>
            <th>నగదు రసీదు సంఖ్య</th><td><strong>${escapeHtml(receiptIdStr)}</strong></td>
            <th>రసీదు తేదీ</th><td><strong>${escapeHtml(receiptDateStr)}</strong></td>
          </tr>
          <tr>
            <th>లెవెల్-1 వెరిఫైయర్</th><td><strong>${escapeHtml(verifierIdStr)}</strong></td>
            <th>వెరిఫైయర్ తనిఖీ తేదీ</th><td><strong>${escapeHtml(verifiedDateStr)}</strong></td>
          </tr>
        </table>

        <div class="rules">
          <strong>ముఖ్య నిబంధనలు (Terms &amp; Conditions):</strong>
          <ol>
            <li>ఈ అనుమతి పత్రంలోని GP Permission No. మరియు ముగింపు తేదీని బ్యానర్ కుడివైపు క్రింది మూలలో స్పష్టంగా ముద్రించాలి.</li>
            <li>ప్లాస్టిక్ ఫ్లెక్సీ వాడినట్లు గాని ట్రాఫిక్/విద్యుత్ స్తంభాలకు ఆటంకం కలిగించినట్లు గాని తేలితే అనుమతి తక్షణమే రద్దు చేయబడును.</li>
            <li>అనుమతి గడువు ముగిసిన 24 గంటలలోపు బ్యానర్ తొలగించనిచో పంచాయతీ సిబ్బంది తొలగించి అదనపు జరిమానా వసూలు చేయును.</li>
          </ol>
        </div>
      </div>

      <div>
        <div class="validation-banner">
          <strong>డిజిటల్ ధృవీకరణ &amp; క్షేత్రస్థాయి తనిఖీ గమనిక (Mana Ooru Verification &amp; Ground-Level Validation):</strong>
          ఈ అనుమతి పత్రంలోని వివరాలు మరియు రుసుము చెల్లింపును <strong>మన ఊరు (Mana Ooru - VMS AP) పోర్టల్</strong>‌లో QR కోడ్ ద్వారా ఆన్‌లైన్‌లో ధృవీకరించబడును. అయితే క్షేత్రస్థాయి (Ground-Level) తనిఖీ మరియు చట్టపరమైన చెల్లుబాటు కోసం <strong>పంచాయతీ కార్యదర్శి వారి భౌతిక సంతకం (Physical Signature Required) మరియు కార్యాలయ ముద్ర</strong> తప్పనిసరి.
        </div>

        <div class="footer-sign">
          <div class="qr-wrap">
            <img src="${qrDataUri}" class="qr-main" alt="QR"/>
            <div class="qr-caption">
              <strong>VERIFY IN MANA OORU PORTAL</strong><br/>
              <span class="mono-id">${escapeHtml(permissionNumber)}</span><br/>
              Details Verified Online &bull; Scan QR
            </div>
          </div>
          <div class="sec-sign-box">
            <div class="sec-physical-space"></div>
            <div class="sec-label">పంచాయతీ కార్యదర్శి భౌతిక సంతకం &amp; కార్యాలయ ముద్ర</div>
            <div class="sec-sub">(Physical Signature Required for Ground-Level Validation) &bull; ${escapeHtml(pNameTe)}</div>
          </div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

  const buf = await renderHtmlToPdfBuffer(html);
  if (buf) return buf;

  // Fallback minimal PDFKit slip if Chromium binary is unavailable
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(14).text(`GP PERMISSION SLIP: ${permissionNumber}`);
    doc.moveDown().fontSize(11).text(`Applicant: ${appInfo.applicantName || '-'}`);
    doc.text(`Approved Center: ${banner.approvedLocation || banner.proposedLocation || '-'}`);
    doc.text(`Fee Paid (Cash): Rs. ${fee.feeAmount || 0} | Receipt: ${fee.receiptNumber || '-'}`);
    doc.moveDown(2).text('Physical Signature & Seal of Panchayat Secretary: __________________________');
    doc.end();
  });
}

/**
 * Generates Landscape A4 Monthly Register PDF matching the uploaded Telugu 10-column Register.
 */
export async function generateAdRegisterPdfBuffer({
  items = [],
  panchayatDetails = {},
  financialYear = '2026 - 2027',
  monthLabel = 'అన్ని నెలలు',
  summary = {},
}) {
  const pNameTe = pickTePrimary(panchayatDetails.panchayatNameTe, panchayatDetails.panchayatName);
  const mNameTe = pickTePrimary(panchayatDetails.mandalNameTe, panchayatDetails.mandalName);
  const dNameTe = formatDistrictTe(panchayatDetails.districtNameTe, panchayatDetails.districtName);

  const rowsHtml =
    items.length === 0
      ? `<tr><td colspan="10" style="text-align:center;padding:18px;color:#64748B;">ఎంచుకున్న కాలానికి అనుమతి రికార్డులు లేవు (No records found).</td></tr>`
      : items
          .map((item, idx) => {
            const appInfo = item.applicantDetails || {};
            const banner = item.bannerDetails || {};
            const fee = item.feeDetails || {};
            const rem = item.removalDetails || {};
            const fineTxt = Number(rem.fineAmount || 0) > 0 ? `<br/>జరిమానా: ₹${rem.fineAmount}` : '';
            return `<tr>
              <td style="text-align:center;">${idx + 1}</td>
              <td>${escapeHtml(formatDateIN(item.timestamps?.createdAt))}<br/><strong>${escapeHtml(item.permissionNumber || item.referenceNumber)}</strong></td>
              <td>${escapeHtml(pickBiText(appInfo.applicantNameTe, appInfo.applicantName))}<br/>${escapeHtml(appInfo.mobileNumber || '—')}</td>
              <td>${escapeHtml(AD_TYPE_TE[banner.adType] || banner.adType)}<br/>${escapeHtml(MATERIAL_TE[banner.bannerMaterial] || banner.bannerMaterial)}</td>
              <td>${escapeHtml(banner.widthFt)}&times;${escapeHtml(banner.heightFt)} అ. (${escapeHtml(banner.bannerCount || 1)})<br/>${escapeHtml(banner.totalAreaSqFt)} చ.అ.</td>
              <td>${escapeHtml(pickBiText(banner.approvedLocationTe || banner.proposedLocationTe, banner.approvedLocation || banner.proposedLocation))}</td>
              <td>${escapeHtml(formatDateIN(banner.fromDate))} నుండి<br/>${escapeHtml(formatDateIN(banner.toDate))}</td>
              <td>${fee.paymentStatus === 'exempt_free' ? '₹ 0 (ఉచితం)' : `<strong>₹ ${escapeHtml(fee.feeAmount || 0)}/-</strong> (Cash)<br/>రసీదు: ${escapeHtml(fee.receiptNumber || '—')}`}</td>
              <td>${rem.removedDate ? escapeHtml(formatDateIN(rem.removedDate)) : '—'}<br/>${escapeHtml(REMOVAL_TE[rem.removalStatus] || rem.removalStatus || 'ప్రదర్శనలో ఉంది')}${fineTxt}</td>
              <td>${escapeHtml(item.approvalDetails?.secretaryName || item.approvalDetails?.secretaryEmployeeId || item.applicationStatus)}</td>
            </tr>`;
          })
          .join('');

  const html = `<!doctype html>
<html lang="te">
<head>
<meta charset="utf-8">
${TELUGU_PDF_FONT_LINK}
<style>
  @page { size: A4 landscape; margin: 10mm 11mm; }
  body { font-family: "Mandali", "Noto Sans Telugu", "Nirmala UI", "Segoe UI", sans-serif; color: #0F172A; font-size: 9.8px; margin: 0; }
  .head { text-align: center; margin-bottom: 6px; }
  .head h1 { font-family: "Ramabhadra", "Mandali", "Nirmala UI", sans-serif; margin: 0; font-size: 15px; }
  .head .sub { font-size: 10.5px; font-weight: 600; color: #334155; }
  .head .title { font-size: 12px; font-weight: 800; color: #166534; margin-top: 2px; }
  .meta { display: flex; justify-content: space-between; font-size: 10px; font-weight: 700; margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #334155; padding: 4px 5px; vertical-align: top; font-size: 9px; }
  th { background: #F1F5F9; font-weight: 800; text-align: center; }
  .closing { margin-top: 8px; padding: 6px 10px; background: #ECFDF5; border: 1px solid #166534; font-weight: 700; font-size: 10px; }
  .signs { display: flex; justify-content: space-between; margin-top: 26px; font-weight: 700; font-size: 10.5px; }
</style>
</head>
<body>
  <div class="head">
    <h1>గ్రామ పంచాయతీ కార్యాలయం, ${escapeHtml(pNameTe)}</h1>
    <div class="sub">మండలం: ${escapeHtml(mNameTe)}, జిల్లా: ${escapeHtml(dNameTe)}</div>
    <div class="title">బహిరంగ ప్రకటనలు / బ్యానర్ల అనుమతి &amp; రుసుము వసూళ్ల రిజిస్టర్</div>
  </div>
  <div class="meta">
    <div>ఆర్థిక సంవత్సరం: ${escapeHtml(financialYear)}</div>
    <div>నెల: ${escapeHtml(monthLabel)}</div>
    <div>జారీ తేదీ: ${escapeHtml(formatDateIN(new Date().toISOString()))}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:28px;">క్ర.సం.</th>
        <th>దరఖాస్తు తేదీ &amp; అనుమతి సంఖ్య (GP No.)</th>
        <th>దరఖాస్తుదారుని / సంస్థ పేరు &amp; ఫోన్ నంబర్</th>
        <th>ప్రకటన రకం &amp; మెటీరియల్</th>
        <th>బ్యానర్ సైజు (అడుగులలో) &amp; మొత్తం చ.అ.</th>
        <th>అనుమతించిన ప్రదేశం (సెంటర్ పేరు)</th>
        <th>అనుమతి కాలపరిమితి (నుండి - వరకు)</th>
        <th>వసూలైన రుసుము (₹) &amp; రసీదు నంబర్</th>
        <th>బ్యానర్ తొలగించిన తేదీ &amp; స్థితి / జరిమానా వివరాలు</th>
        <th>పంచాయతీ కార్యదర్శి ఆమోదం</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
  <div class="closing">
    నెలవారీ సమీక్ష (Monthly Closing): &nbsp; మొత్తం అనుమతులు: ${escapeHtml(summary.totalPermissions ?? items.length)} &nbsp; | &nbsp; వసూలైన రుసుము: ₹ ${escapeHtml(Number(summary.totalFeeCollected || 0).toFixed(2))}/- &nbsp; | &nbsp; వసూలైన జరిమానా: ₹ ${escapeHtml(Number(summary.totalFineCollected || 0).toFixed(2))}/- &nbsp; | &nbsp; మొత్తం జమ: ₹ ${escapeHtml(Number(summary.totalDeposit || 0).toFixed(2))}/-
  </div>
  <div class="signs">
    <div>పంచాయతీ కార్యదర్శి సంతకం &amp; ముద్ర<br/><span style="font-weight:400;font-size:9.5px;">${escapeHtml(pNameTe)} గ్రామ పంచాయతీ</span></div>
    <div style="text-align:right;">సర్పంచ్ సంతకం &amp; ముద్ర<br/><span style="font-weight:400;font-size:9.5px;">${escapeHtml(pNameTe)} గ్రామ పంచాయతీ</span></div>
  </div>
</body>
</html>`;

  const buf = await renderHtmlToPdfBuffer(html);
  if (buf) return buf;

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 28 });
    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
    doc.fontSize(13).text(`Advertisement Permission Register - ${panchayatDetails.panchayatName || ''}`);
    doc.moveDown().fontSize(10).text(`Permissions: ${summary.totalPermissions ?? items.length} | Fee: Rs. ${summary.totalFeeCollected || 0} | Total: Rs. ${summary.totalDeposit || 0}`);
    doc.end();
  });
}
