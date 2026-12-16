// Incident response plan builder with a one-page contact sheet. Plan text
// lives in governance-tool-formulas.js; the preview uses text nodes only.
(function () {
  'use strict';
  const G = window.StackRowGovernance;
  const T = window.StackRowTool;
  if (!G || !T) return;
  const { IrPlan } = G;
  const people = IrPlan.ROLES.flatMap(([k]) => [`r_${k}`, `p_${k}`]);
  T.mount({
    icon: 'shield',
    name: 'Incident Response Plan Builder', file: 'incident-response-plan', storeKey: 'stackrow:ir-plan:v1',
    private: ['org', 'report', 'retainer', 'insurer', 'police', ...people],
    exporters: [
      { label: 'Download plan (Markdown)', mime: 'text/markdown;charset=utf-8', extension: 'md', filename: last => `stack-row-incident-response-plan-${last.date}`, build: last => last.markdown },
      { label: 'Download plan for Word (.doc)', mime: 'application/msword', extension: 'doc', filename: last => `stack-row-incident-response-plan-${last.date}`, build: last => G.wordHtml(last.markdown, 'Incident Response Plan') },
      { label: 'Download contact sheet (.doc)', mime: 'application/msword', extension: 'doc', filename: last => `stack-row-incident-contact-sheet-${last.date}`, build: last => G.wordHtml(last.sheet, 'Incident Contact Sheet') }
    ],
    example: { values: { org: 'Example Co', effective: '2027-01-04', report: 'the IT help desk on 555-0100', r_lead: 'Alex Rivera', p_lead: '555-0101', r_deputy: 'Sam Lee', p_deputy: '555-0102', r_tech: 'IT on-call', p_tech: '555-0103', r_legal: 'General counsel', r_comms: 'Head of marketing', r_exec: 'Chief operating officer', cat_ransomware: '1', cat_bec: '1', cat_breach: '1', cat_account: '1', cat_supplier: '1', t1: '15 minutes', t2: '1 hour', t3: '4 hours', t4: 'Next business day', q_critical: '1', q_sensitive: '', q_ransom: '', q_spread: '1', q_users: '40' } },
    compute(c, { viz }) {
      const users = c.number('q_users', { max: 1e9 });
      if (Number.isNaN(users)) return null;
      const o = { org: c.value('org'), effective: c.value('effective'), report: c.value('report'), retainer: c.value('retainer'), insurer: c.value('insurer'), police: c.value('police'), categories: IrPlan.CATEGORIES.map(([k]) => k).filter(k => c.checked(`cat_${k}`)), times: { 1: c.value('t1'), 2: c.value('t2'), 3: c.value('t3'), 4: c.value('t4') } };
      for (const name of people) o[name] = c.value(name);
      const markdown = IrPlan.markdown(o);
      const sheet = IrPlan.contactSheet(o);
      const asked = ['q_critical', 'q_sensitive', 'q_ransom', 'q_spread'].some(n => c.value(n)) || users > 0;
      const sev = IrPlan.severity({ critical: !!c.value('q_critical'), sensitive: !!c.value('q_sensitive'), ransomware: !!c.value('q_ransom'), spreading: !!c.value('q_spread'), users });
      const [, label] = IrPlan.SEVERITY[sev - 1];
      const filled = IrPlan.ROLES.filter(([k]) => c.value(`r_${k}`).trim()).length;
      const preview = T.el('figure', 'viz');
      preview.append(T.el('figcaption', '', 'Plan preview'));
      const pre = T.el('pre', 'calc-pre', markdown);
      pre.style.whiteSpace = 'pre-wrap'; pre.style.fontSize = '0.8rem'; pre.style.lineHeight = '1.5'; pre.style.maxHeight = '28rem'; pre.style.overflow = 'auto'; pre.tabIndex = 0;
      preview.append(pre);
      return {
        markdown, sheet,
        nodes: [preview],
        metrics: [[asked ? 'Severity check' : 'Plan sections', asked ? `${sev}. ${label}` : '11', asked ? `Notify the lead within ${o.times[sev] || 'the time you set'}` : 'Plus a one-page contact sheet', true], ['Roles assigned', `${filled} of ${IrPlan.ROLES.length}`], ['Incident categories', String(o.categories.length)]],
        lines: ['The plan follows NIST SP 800-61 Rev. 3 and covers roles, severity, escalation, containment, evidence, recovery, communications, suppliers and review.', 'Print the contact sheet and keep a copy offline, because email and chat may be down during an incident.'],
        warning: filled < 2 ? 'Name at least an incident lead and a deputy so someone can always act.' : '',
        inputs: [['Roles assigned', `${filled} of ${IrPlan.ROLES.length}`], ['Categories', String(o.categories.length)]],
        outputs: [['Plan sections', '11'], ...(asked ? [['Severity check', `${sev}. ${label}`]] : [])]
      };
    }
  });
})();
