/**
 * Shared designation priority, salutation formatting, and chronological tenure helpers
 * for Multi-Level Administration, Historical Lists, and Staff directories.
 */

export function formatNameWithSalutation(rawName = '', prefix = '', salutation = '') {
  const cleanName = String(rawName || '').trim();
  const sal = String(prefix || salutation || '').trim();
  if (!cleanName) return sal || '';
  if (!sal) return cleanName;
  if (cleanName.toLowerCase().startsWith(`${sal.toLowerCase()} `)) return cleanName;
  if (cleanName.toLowerCase() === sal.toLowerCase()) return cleanName;
  return `${sal} ${cleanName}`.trim();
}

export function resolveDesignationPriority({
  level = '',
  category = '',
  roleKey = '',
  designationTitle = '',
  assignedWard = '',
  orderNumber = null,
  orderRank = null,
} = {}) {
  const rk = String(roleKey || '').trim().toLowerCase();
  const title = String(designationTitle || '').trim().toLowerCase();
  const scope = String(category || level || '').trim().toLowerCase();

  // State / Higher Admin
  if (rk === 'chief_minister' || (/\bchief minister\b/i.test(title) && !/deputy/i.test(title))) return 1;
  if (rk === 'deputy_chief_minister' || /deputy\s*chief\s*minister/i.test(title)) return 2;
  if (rk === 'minister_pr_rd' || /minister.*panchayat/i.test(title)) return 3;
  if (rk === 'principal_secretary_pr_rd' || /special\s*chief\s*secretary|principal\s*secretary/i.test(title)) return 4;
  if (rk === 'commissioner_pr_rd' || /\bcommissioner\b/i.test(title)) return 5;
  if (rk === 'member_of_parliament' || /\bmember of parliament\b|\(mp\)/i.test(title)) return 10;
  if (rk === 'member_of_legislative_assembly' || /\blegislative assembly\b|\(mla\)/i.test(title)) return 20;

  // District Admin
  if (rk === 'district_collector' || (/collector/i.test(title) && !/joint/i.test(title))) return 1;
  if (rk === 'zp_chairman' || /zilla\s*parishad\s*chair(man|person)|\bzp\s*chair(man|person)/i.test(title)) return 2;
  if (rk === 'joint_collector' || /joint\s*collector/i.test(title)) return 3;
  if (rk === 'ceo_zp' || /\bceo\b|chief executive officer/i.test(title)) return 4;
  if (rk === 'district_panchayat_officer' || /\bdpo\b|district\s*panchayat\s*officer/i.test(title)) return 5;
  if (/divisional\s*panchayat\s*officer|\bdlpo\b/i.test(title)) return 6;
  if (scope === 'district' && (rk === 'zptc' || /\bzptc\b/i.test(title))) return 10;

  // Mandal & Territorial (MPP / ZPTC [1 per Mandal] / MPTC [Village-mapped] / MPDO / Tahsildar / EORD)
  if (scope === 'mandal') {
    if (rk === 'mpp' || /mandal\s*parishad\s*president|\bmpp\b/i.test(title)) return 1;
    if (rk === 'zptc' || /\bzptc\b|zilla\s*parishad\s*territorial/i.test(title)) return 2;
    if (rk === 'mptc' || /\bmptc\b|mandal\s*parishad\s*territorial/i.test(title)) return 3;
    if (rk === 'mpdo' || /\bmpdo\b|mandal\s*parishad\s*development/i.test(title)) return 4;
    if (rk === 'tahsildar' || /tahsildar|\bmro\b/i.test(title)) return 5;
    if (rk === 'eord' || /extension\s*officer|\beord\b/i.test(title)) return 6;
  }

  // Village Governing Body (Gram Panchayat strictly)
  if (rk === 'sarpanch' || (/sarpanch/i.test(title) && !/upa|vice|secretary/i.test(title))) return 1;
  if (rk === 'upa_sarpanch' || /upa[-\s]*sarpanch|vice[-\s]*sarpanch/i.test(title)) return 2;
  if (rk === 'secretary' || (/panchayat\s*secretary|secretary/i.test(title) && scope !== 'sachivalayam_staff')) return 3;
  if (rk === 'ward_member' || /ward\s*member/i.test(title)) {
    const wNum = parseInt(String(assignedWard || '').replace(/\D/g, ''), 10);
    return 100 + (Number.isFinite(wNum) ? wNum : 99);
  }

  // Panchayat Staff Seniority
  if (scope === 'panchayat_staff') {
    if (/accountant|gumastha|bill\s*collector|junior\s*assistant/i.test(title)) return 1;
    if (/data\s*entry|computer\s*operator/i.test(title)) return 2;
    if (/rws|water|pump/i.test(title)) return 3;
    if (/lineman|electrician|watchman/i.test(title)) return 4;
    if (/green\s*ambassador|sanitation|sweeper/i.test(title)) return 5;
  }

  // Sachivalayam / Village Secretariat Staff Seniority
  if (scope === 'sachivalayam_staff') {
    if (/panchayat\s*secretary/i.test(title)) return 1;
    if (/digital\s*assistant|data\s*processing|\bedpa\b/i.test(title)) return 2;
    if (/\bvro\b|village\s*revenue/i.test(title)) return 3;
    if (/surveyor/i.test(title)) return 4;
    if (/engineering\s*assistant/i.test(title)) return 5;
    if (/energy\s*assistant|lineman/i.test(title)) return 6;
    if (/agriculture/i.test(title)) return 7;
    if (/horticulture/i.test(title)) return 8;
    if (/veterinary|animal|fisheries/i.test(title)) return 9;
    if (/\banm\b|health\s*worker/i.test(title)) return 10;
    if (/welfare/i.test(title)) return 11;
    if (/mahila\s*police|women\s*&\s*child/i.test(title)) return 12;
  }

  if (orderNumber !== null && orderNumber !== undefined && orderNumber !== '') {
    const n = Number(orderNumber);
    if (Number.isFinite(n)) return 50 + n;
  }
  if (orderRank !== null && orderRank !== undefined && orderRank !== '') {
    const n = Number(orderRank);
    if (Number.isFinite(n)) return 50 + n;
  }
  return 999;
}

/**
 * Parses tenure start strings (`YYYY-MM-DD`, `YYYY-MM`, `YYYY`, `DD MMM YYYY`, etc.)
 * into sortable UTC epoch milliseconds for chronological serial assignment.
 */
export function parseTenureStartMs(val = '') {
  const s = String(val || '').trim();
  if (!s) return Number.MAX_SAFE_INTEGER;
  if (/^\d{4}$/.test(s)) return Date.UTC(Number(s), 0, 1);
  if (/^\d{4}-\d{1,2}$/.test(s)) {
    const [y, m] = s.split('-').map(Number);
    return Date.UTC(y, Math.max(0, m - 1), 1);
  }
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(s)) {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, Math.max(0, m - 1), d);
  }
  const parsed = Date.parse(s);
  if (Number.isFinite(parsed)) return parsed;
  const yr = s.match(/\b(19\d{2}|20\d{2})\b/);
  if (yr) return Date.UTC(Number(yr[1]), 0, 1);
  return Number.MAX_SAFE_INTEGER;
}

export function computeTenureDuration(termStarted = '', termEnded = '', isCurrent = false) {
  const s = String(termStarted || '').trim();
  const e = String(termEnded || '').trim();
  if (!s) return '';
  if (isCurrent || /present|incumbent|active|continuing/i.test(e)) {
    return /^\d{4}/.test(s) ? `Since ${s.slice(0, 4)}` : `Since ${s}`;
  }
  if (!e) return '';

  // Pure 4-digit year range
  if (/^\d{4}$/.test(s) && /^\d{4}$/.test(e)) {
    const diff = Number(e) - Number(s);
    if (diff > 0) return diff === 1 ? '1 year' : `${diff} years`;
    if (diff === 0) return 'Within 1 year';
  }

  const msStart = parseTenureStartMs(s);
  const msEnd = parseTenureStartMs(e);
  if (msStart < Number.MAX_SAFE_INTEGER && msEnd < Number.MAX_SAFE_INTEGER && msEnd >= msStart) {
    const totalDays = Math.round((msEnd - msStart) / 86400000);
    if (totalDays >= 365) {
      const years = Math.floor(totalDays / 365);
      const remDays = totalDays % 365;
      const yPart = years === 1 ? '1 year' : `${years} years`;
      return remDays > 0 ? `${yPart}, ${remDays} days` : yPart;
    }
    return totalDays === 1 ? '1 day' : `${totalDays} days`;
  }
  return '';
}

export function sortHistoryChronologically(list = []) {
  return [...list]
    .sort((a, b) => {
      const sa = parseTenureStartMs(a?.termStarted);
      const sb = parseTenureStartMs(b?.termStarted);
      if (sa !== sb) return sa - sb;
      const ea = parseTenureStartMs(a?.termEnded);
      const eb = parseTenureStartMs(b?.termEnded);
      if (ea !== eb) return ea - eb;
      return String(a?.recordId || '').localeCompare(String(b?.recordId || ''));
    })
    .map((item, idx) => ({
      ...item,
      serialNo: idx + 1,
    }));
}
