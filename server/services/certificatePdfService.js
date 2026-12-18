import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import { serverConfig } from '../config/env.js';

function formatDisplayDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Generates an official structured A4 Certificate PDF buffer with an embedded QR code verification block.
 * Does NOT fabricate government seals or digital cryptographic signatures.
 */
export async function generateCertificatePdfBuffer({
  application,
  certificateNumber,
  issuedAt,
  validUntil,
  settings = {},
}) {
  const verifyUrl = `${serverConfig.frontendOrigin.replace(/\/$/, '')}/public/services?tab=verify&verify=${encodeURIComponent(
    certificateNumber
  )}`;

  const qrBuffer = await QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 140,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });

  const emblemPath = path.join(serverConfig.projectRoot, 'src', 'assets', 'images', 'aplogo.png');
  const hasEmblem = fs.existsSync(emblemPath);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      info: {
        Title: `${application?.certificateType?.name || 'Panchayat Certificate'} - ${certificateNumber}`,
        Author: `Gram Panchayat ${application?.panchayatDetails?.panchayatName || ''}, Andhra Pradesh`,
        Subject: `Citizen Certificate Reference ${application?.referenceNumber || ''}`,
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;

    // Outer double border (Deep Green & Saffron Gold)
    doc.rect(24, 24, pageW - 48, pageH - 48).lineWidth(2).stroke('#166534');
    doc.rect(30, 30, pageW - 60, pageH - 60).lineWidth(0.75).stroke('#D97706');

    // Top Header Band
    let cursorY = 46;
    if (hasEmblem) {
      try {
        doc.image(emblemPath, pageW / 2 - 26, cursorY, { width: 52, height: 52 });
        cursorY += 58;
      } catch {
        cursorY += 8;
      }
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(11)
      .fillColor('#166534')
      .text('GOVERNMENT OF ANDHRA PRADESH • PANCHAYAT RAJ & RURAL DEVELOPMENT', 44, cursorY, {
        align: 'center',
        width: pageW - 88,
      });

    cursorY += 16;
    const pName = application?.panchayatDetails?.panchayatName || 'Gram Panchayat';
    const mName = application?.panchayatDetails?.mandalName || 'Mandal';
    const dName = application?.panchayatDetails?.districtName || 'District';

    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#0F172A')
      .text(`${settings?.issuingAuthorityPrefix || 'GRAM PANCHAYAT OFFICE'}: ${String(pName).toUpperCase()}`, 44, cursorY, {
        align: 'center',
        width: pageW - 88,
      });

    cursorY += 17;
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#475569')
      .text(`Mandal: ${mName}   |   District: ${dName}   |   State: Andhra Pradesh`, 44, cursorY, {
        align: 'center',
        width: pageW - 88,
      });

    cursorY += 20;
    doc.moveTo(44, cursorY).lineTo(pageW - 44, cursorY).lineWidth(1).stroke('#CBD5E1');
    cursorY += 14;

    // Certificate Title Pill Banner
    doc.roundedRect(70, cursorY, pageW - 140, 32, 6).fill('#166534');
    doc
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor('#FFFFFF')
      .text(String(application?.certificateType?.name || 'CITIZEN CERTIFICATE').toUpperCase(), 70, cursorY + 9, {
        align: 'center',
        width: pageW - 140,
      });

    cursorY += 46;

    // Reference & Certificate Numbers row
    doc.roundedRect(44, cursorY, pageW - 88, 42, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#64748B');
    doc.text('CERTIFICATE NUMBER', 56, cursorY + 8);
    doc.text('APPLICATION REF NO.', 236, cursorY + 8);
    doc.text('DATE OF ISSUE', 420, cursorY + 8);

    doc.font('Helvetica-Bold').fontSize(10).fillColor('#0F172A');
    doc.text(certificateNumber, 56, cursorY + 21);
    doc.text(application?.referenceNumber || '—', 236, cursorY + 21);
    doc.text(formatDisplayDate(issuedAt), 420, cursorY + 21);

    cursorY += 58;

    // Narrative Preamble
    const appDetails = application?.applicantDetails || {};
    const guardianLine = appDetails.guardianName
      ? ` (${appDetails.guardianRelation || 'S/o / D/o / W/o'}: ${appDetails.guardianName})`
      : '';

    doc
      .font('Helvetica')
      .fontSize(10.5)
      .fillColor('#1E293B')
      .text(
        `This is to record that based on Level-1 Field Verification and formal Panchayat Secretary approval under ${pName} Gram Panchayat, Mandal ${mName}, District ${dName}, Andhra Pradesh, the following certificate particulars are issued:`,
        44,
        cursorY,
        { width: pageW - 88, lineGap: 4 }
      );

    cursorY += 48;

    // Applicant Particulars Table
    const rows = [
      ['Applicant Full Name', `${appDetails.fullName || '—'}${guardianLine}`],
      ['Date of Birth / Gender', `${appDetails.dateOfBirth || '—'}  /  ${appDetails.gender || '—'}`],
      ['Residential Address', `${appDetails.address || '—'}${appDetails.ward ? ` (Ward/Habitation: ${appDetails.ward})` : ''}`],
      ['Administrative Jurisdiction', `Gram Panchayat: ${pName}, Mandal: ${mName}, District: ${dName}, AP`],
      ['Certificate Category', application?.certificateType?.name || '—'],
      ['Validity Information', validUntil ? `Valid until ${formatDisplayDate(validUntil)}` : (application?.certificateType?.validityNote || 'As per Grama Sachivalayam norms')],
    ];

    const extra = appDetails.extraDetails || {};
    Object.entries(extra).forEach(([k, v]) => {
      if (v) {
        rows.push([String(k).replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), String(v)]);
      }
    });

    for (let idx = 0; idx < rows.length; idx += 1) {
      const [label, value] = rows[idx];
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      const valHeight = Math.max(24, doc.heightOfString(String(value), { width: pageW - 260 }) + 12);
      doc.rect(44, cursorY, pageW - 88, valHeight).fillAndStroke(bg, '#E2E8F0');
      doc
        .font('Helvetica-Bold')
        .fontSize(9)
        .fillColor('#475569')
        .text(label, 54, cursorY + 7, { width: 155 });
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor('#0F172A')
        .text(String(value), 215, cursorY + 7, { width: pageW - 270 });
      cursorY += valHeight;
    }

    cursorY += 18;

    // Two-Level Verification & Approval Trail Box
    const ver = application?.verificationDetails || {};
    const appv = application?.approvalDetails || {};

    doc.roundedRect(44, cursorY, pageW - 88, 66, 4).fillAndStroke('#ECFDF5', '#A7F3D0');
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#166534').text('TWO-LEVEL WORKFLOW VERIFICATION SUMMARY', 54, cursorY + 8);
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#1E293B')
      .text(
        `Level-1 Verified By: ${ver.verifierName || 'Verifier'} (Employee ID: ${ver.verifierEmployeeId || '—'}) on ${formatDisplayDate(ver.verifiedAt || ver.forwardedAt)} | Remarks: ${ver.remarks || 'Verified'}`,
        54,
        cursorY + 23,
        { width: pageW - 108 }
      );
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#1E293B')
      .text(
        `Level-2 Approved By: ${appv.secretaryName || 'Panchayat Secretary'} (Employee ID: ${appv.secretaryEmployeeId || '—'}) on ${formatDisplayDate(appv.decidedAt)} | Remarks: ${appv.remarks || 'Approved'}`,
        54,
        cursorY + 42,
        { width: pageW - 108 }
      );

    // Bottom QR + Signature Placeholder Area (pinned cleanly near bottom)
    const bottomY = pageH - 175;
    doc.image(qrBuffer, 48, bottomY, { width: 88, height: 88 });
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#0F172A')
      .text('SCAN TO VERIFY', 48, bottomY + 91, { width: 88, align: 'center' });
    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor('#64748B')
      .text(certificateNumber, 44, bottomY + 101, { width: 96, align: 'center' });

    // Authorized Signature Block (No fabricated signature image)
    const sigX = pageW - 260;
    doc.rect(sigX, bottomY + 6, 212, 72).lineWidth(0.75).dash(3, { space: 2 }).stroke('#94A3B8');
    doc.undash();
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#64748B')
      .text('Authorized Signature / Official Endorsement Area', sigX + 8, bottomY + 16, {
        width: 196,
        align: 'center',
      });
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#0F172A')
      .text(appv.secretaryName || 'Panchayat Secretary', sigX + 8, bottomY + 42, {
        width: 196,
        align: 'center',
      });
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#166534')
      .text(`Panchayat Secretary • ${pName} Gram Panchayat`, sigX + 8, bottomY + 56, {
        width: 196,
        align: 'center',
      });

    // Statutory Disclaimer Footer
    doc.moveTo(44, pageH - 62).lineTo(pageW - 44, pageH - 62).lineWidth(0.5).stroke('#CBD5E1');
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#64748B')
      .text(
        settings?.disclaimerText ||
          'Generated via Mana Ooru (VMS-AP) Digital Certificate Workflow. Official statutory acceptance is subject to authorized Panchayat verification and applicable Government of Andhra Pradesh rules.',
        44,
        pageH - 54,
        { width: pageW - 88, align: 'center' }
      );

    doc.end();
  });
}

/**
 * Generates a structured Citizen Acknowledgement Letter PDF with Reference Number,
 * Citizen Particulars, Jurisdiction, and QR status tracking link.
 */
export async function generateAcknowledgementPdfBuffer({
  title = 'CITIZEN ACKNOWLEDGEMENT LETTER',
  applicationTypeLabel = 'Service Request',
  referenceNumber,
  submittedAt,
  citizenName,
  guardianRelation,
  guardianName,
  aadhaarMasked,
  mobileNumber,
  email,
  address,
  panchayatDetails = {},
  summaryRows = [],
  nextStepsText = '',
}) {
  const trackUrl = `${serverConfig.frontendOrigin.replace(/\/$/, '')}/public/services?tab=track`;
  const qrBuffer = await QRCode.toBuffer(`${trackUrl}&ref=${encodeURIComponent(referenceNumber || '')}`, {
    type: 'png',
    width: 120,
    margin: 1,
    color: { dark: '#0F172A', light: '#FFFFFF' },
  });

  const emblemPath = path.join(serverConfig.projectRoot, 'src', 'assets', 'images', 'aplogo.png');
  const hasEmblem = fs.existsSync(emblemPath);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 42,
      info: {
        Title: `${title} - ${referenceNumber}`,
        Author: `Mana Ooru - Grama Sachivalayam ${panchayatDetails?.panchayatName || ''}`,
      },
    });

    const chunks = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;

    doc.rect(24, 24, pageW - 48, pageH - 48).lineWidth(1.8).stroke('#166534');
    doc.rect(30, 30, pageW - 60, pageH - 60).lineWidth(0.75).stroke('#D97706');

    let y = 44;
    if (hasEmblem) {
      try {
        doc.image(emblemPath, pageW / 2 - 24, y, { width: 48, height: 48 });
        y += 54;
      } catch {
        y += 6;
      }
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#166534')
      .text('GOVERNMENT OF ANDHRA PRADESH • MANA OORU CITIZEN PORTAL', 44, y, {
        align: 'center',
        width: pageW - 88,
      });

    y += 16;
    const pName = panchayatDetails?.panchayatName || 'Gram Panchayat';
    const mName = panchayatDetails?.mandalName || 'Mandal';
    const dName = panchayatDetails?.districtName || 'District';
    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor('#0F172A')
      .text(`GRAMA SACHIVALAYAM / GRAM PANCHAYAT: ${String(pName).toUpperCase()}`, 44, y, {
        align: 'center',
        width: pageW - 88,
      });

    y += 15;
    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#475569')
      .text(`Mandal: ${mName}   |   District: ${dName}   |   Andhra Pradesh`, 44, y, {
        align: 'center',
        width: pageW - 88,
      });

    y += 18;
    doc.roundedRect(64, y, pageW - 128, 30, 5).fill('#166534');
    doc
      .font('Helvetica-Bold')
      .fontSize(12.5)
      .fillColor('#FFFFFF')
      .text(String(title).toUpperCase(), 64, y + 8, {
        align: 'center',
        width: pageW - 128,
      });

    y += 42;
    doc.roundedRect(44, y, pageW - 88, 42, 4).fillAndStroke('#F8FAFC', '#E2E8F0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748B');
    doc.text('APPLICATION / REFERENCE NUMBER', 54, y + 7);
    doc.text('SUBMISSION TYPE', 250, y + 7);
    doc.text('DATE OF SUBMISSION', 415, y + 7);

    doc.font('Helvetica-Bold').fontSize(10).fillColor('#166534');
    doc.text(referenceNumber || '—', 54, y + 20);
    doc.fillColor('#0F172A');
    doc.text(applicationTypeLabel, 250, y + 20);
    doc.text(formatDisplayDate(submittedAt), 415, y + 20);

    y += 56;
    const rows = [
      ['Citizen Full Name', citizenName || '—'],
      [
        guardianRelation ? `${guardianRelation} / Guardian Name` : 'Father / Husband / Guardian Name',
        guardianName || '—',
      ],
      ['Aadhaar Number (Masked)', aadhaarMasked || '—'],
      ['Mobile Number', mobileNumber || '—'],
      ['Email ID', email || '—'],
      ['Residential Address', address || '—'],
      ['Jurisdiction', `${pName} Gram Panchayat, ${mName} Mandal, ${dName} District`],
      ...summaryRows.map(([k, v]) => [k, v || '—']),
    ];

    rows.forEach(([label, val], idx) => {
      const bg = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      const h = Math.max(22, doc.heightOfString(String(val), { width: pageW - 255 }) + 11);
      doc.rect(44, y, pageW - 88, h).fillAndStroke(bg, '#E2E8F0');
      doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#475569').text(label, 54, y + 6, { width: 155 });
      doc.font('Helvetica').fontSize(9.2).fillColor('#0F172A').text(String(val), 215, y + 6, { width: pageW - 265 });
      y += h;
    });

    y += 16;
    if (nextStepsText) {
      doc.roundedRect(44, y, pageW - 88, 56, 4).fillAndStroke('#ECFDF5', '#A7F3D0');
      doc.font('Helvetica-Bold').fontSize(9).fillColor('#166534').text('NEXT STEPS & TRACKING', 54, y + 8);
      doc.font('Helvetica').fontSize(8.5).fillColor('#1E293B').text(nextStepsText, 54, y + 22, { width: pageW - 108 });
      y += 68;
    }

    const bottomY = Math.max(y + 10, pageH - 155);
    doc.image(qrBuffer, 48, bottomY, { width: 76, height: 76 });
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#0F172A').text('TRACK ONLINE', 48, bottomY + 80, { width: 76, align: 'center' });

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#64748B')
      .text(
        'Computer-generated Citizen Acknowledgement Receipt issued by Mana Ooru (VMS-AP). Keep the Application / Reference Number safe for status tracking and verification at your Grama Sachivalayam.',
        140,
        bottomY + 24,
        { width: pageW - 190, lineGap: 3 }
      );

    doc.end();
  });
}
