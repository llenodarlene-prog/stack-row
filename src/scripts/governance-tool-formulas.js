// Pure logic for Stack Row governance builders: AI policy, incident response
// plan and vendor risk assessment. No DOM access, no storage, no network.
(function (root) {
  'use strict';

  const clean = v => String(v ?? '').replace(/[\r\n]+/g, ' ').trim();
  const list = items => items.map(item => `- ${item}`);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  // Parse a yyyy-mm-dd date into UTC parts, or null.
  function parseDate(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
    if (!m) return null;
    const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    return d.getUTCMonth() === +m[2] - 1 ? d : null;
  }
  // Add whole months, clamping to the last day of the target month.
  function addMonths(value, months) {
    const d = parseDate(value);
    if (!d) return null;
    const y = d.getUTCFullYear(), mo = d.getUTCMonth() + months, day = d.getUTCDate();
    const last = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    return new Date(Date.UTC(y, mo, Math.min(day, last))).toISOString().slice(0, 10);
  }
  function longDate(value) {
    const d = parseDate(value);
    return d ? `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}` : '';
  }

  // Minimal Markdown to Word-compatible HTML (headings, lists, tables, bold).
  // Text is escaped first, so entered values can never become markup.
  function wordHtml(markdown, title) {
    const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
    const out = []; let inList = false; let table = null;
    const flush = () => {
      if (inList) { out.push('</ul>'); inList = false; }
      if (table) { out.push('<table border="1" cellpadding="4" style="border-collapse:collapse">' + table.map((r, i) => '<tr>' + r.map(c => i ? `<td>${inline(c)}</td>` : `<th>${inline(c)}</th>`).join('') + '</tr>').join('') + '</table>'); table = null; }
    };
    for (const line of markdown.split('\n')) {
      const h = /^(#{1,3}) (.*)$/.exec(line);
      if (h) { flush(); out.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); continue; }
      if (/^\|/.test(line)) {
        if (inList) { out.push('</ul>'); inList = false; }
        if (/^\|[-| ]+\|$/.test(line)) continue;
        (table = table || []).push(line.replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
        continue;
      }
      if (/^- /.test(line)) { if (table) flush(); if (!inList) { out.push('<ul>'); inList = true; } out.push(`<li>${inline(line.slice(2))}</li>`); continue; }
      flush();
      if (line.trim()) out.push(`<p>${inline(line)}</p>`);
    }
    flush();
    return `<html><head><meta charset="utf-8"><title>${esc(title)}</title></head><body style="font-family:Calibri,Arial,sans-serif">${out.join('\n')}</body></html>\n`;
  }

  // ------------------------------------------------------------- AI policy
  const AiPolicy = {
    USES: [
      ['drafting', 'Drafting and editing internal text, such as emails, notes and outlines'],
      ['summaries', 'Summarizing documents, meetings and research the user is allowed to access'],
      ['code', 'Writing, explaining and reviewing code'],
      ['research', 'Brainstorming and early research, with sources checked before use'],
      ['analysis', 'Analyzing data that contains no prohibited information'],
      ['external', 'Drafting customer-facing or published content, after human review']
    ],
    DATA: [
      ['personal', 'Personal data about customers, employees or other people'],
      ['confidential', 'Confidential customer or partner information'],
      ['secrets', 'Passwords, API keys, tokens and other credentials'],
      ['health', 'Health, medical or other sensitive personal information'],
      ['financial', 'Payment card, bank account and non-public financial information'],
      ['legal', 'Legally privileged material and information under a legal hold'],
      ['code', 'Proprietary source code, unless the tool is approved for it']
    ],
    REVIEW: {
      all: 'A person must review every AI output before it is used outside the team that created it.',
      impact: 'A person must review AI output before it is published, sent to a customer, used in a decision about a person, or used in production code.'
    },
    PERSONAL: {
      no: 'Staff must not use personal AI accounts for work. Use only company-managed accounts on approved tools.',
      approved: 'Personal accounts may be used only for tasks that involve no company data, and only on tools listed as approved.'
    },
    markdown(o) {
      const org = clean(o.org) || 'Our organization';
      const owner = clean(o.owner) || '[Policy owner role]';
      const contact = clean(o.contact) || '[security contact]';
      const tools = String(o.tools || '').split(/[\n,]+/).map(clean).filter(Boolean).slice(0, 30);
      const uses = AiPolicy.USES.filter(([k]) => (o.uses || []).includes(k)).map(([, t]) => t);
      const data = AiPolicy.DATA.filter(([k]) => (o.data || []).includes(k)).map(([, t]) => t);
      const effective = longDate(o.effective) || '[effective date]';
      const next = longDate(addMonths(o.effective, o.reviewMonths || 12)) || '[review date]';
      const L = [];
      L.push(`# ${org} Generative AI Acceptable Use Policy`, '', `**Policy owner:** ${owner}`, `**Effective date:** ${effective}`, `**Next review:** ${next}`);
      L.push('', '## 1. Purpose and Scope', '', `This policy sets the rules for using generative AI tools at ${org}. It applies to all employees, contractors and temporary staff who use AI tools for company work, on any device.`);
      L.push('', '## 2. Roles', '', `- **Policy owner (${owner}):** maintains this policy, the approved tools list and exceptions.`, '- **Managers:** make sure their teams know and follow this policy.', '- **All users:** follow this policy and report problems quickly.', '- **Security and legal:** review new tools and high-risk uses before approval.');
      L.push('', '## 3. Approved Tools and Vendor Approval', '', 'Only the tools below may be used with company information:', '', ...list(tools.length ? tools : ['[Approved tool and plan]']), '', `New AI tools, plugins and browser extensions must be approved by ${owner} before use. Approval checks how the vendor stores, retains and trains on data, its security certifications, and its contract terms.`);
      L.push('', '## 4. Approved Uses', '', 'AI tools may be used for:', '', ...list(uses.length ? uses : ['[Approved use]']), '', 'Any other use needs approval from the policy owner.');
      L.push('', '## 5. Prohibited Data', '', 'Never enter the following into an AI tool unless the policy owner has approved that tool for that data in writing:', '', ...list(data.length ? data : ['[Prohibited data type]']));
      L.push('', '## 6. Human Review and Accuracy', '', AiPolicy.REVIEW[o.review] || AiPolicy.REVIEW.impact, '', 'AI tools can produce errors, invented facts and fake sources. The person who uses an output is responsible for it. Check facts, figures, quotes, citations and code before relying on them.');
      L.push('', '## 7. Decisions About People', '', 'Do not use AI tools to make or materially support decisions about hiring, pay, performance, discipline, credit or access to services without approval from the policy owner and legal review.');
      L.push('', '## 8. Copyright and Intellectual Property', '', '- Do not enter third-party content you have no right to use.', '- Purely AI-generated material may not be protected by copyright. Add meaningful human authorship to work the company needs to own.', '- Check AI output for close copies of existing work before publishing it.');
      L.push('', '## 9. Account Security', '', AiPolicy.PERSONAL[o.personal] || AiPolicy.PERSONAL.no, '', '- Use single sign-on and multi-factor authentication where the tool supports it.', '- Turn off chat history or model training on company data where the plan allows it.', '- Do not connect AI tools to company systems, email or files without approval.');
      L.push('', '## 10. Transparency', '', o.disclose === 'always'
        ? 'Tell customers and readers when content they receive was mainly produced by AI.'
        : 'Tell customers when they are talking to an AI system rather than a person, and label content as AI-generated where the law or a platform requires it.');
      L.push('', '## 11. Incident Reporting', '', `Report any of the following to ${contact} as soon as you notice it:`, '', '- Prohibited data entered into an AI tool', '- An AI output that was harmful, offensive or published with errors', '- An unapproved AI tool in use', '- Suspected account compromise on an AI tool');
      L.push('', '## 12. Training, Exceptions and Review', '', '- New users complete AI training before using approved tools.', `- Exceptions must be approved in writing by ${owner} and recorded.`, `- Breaking this policy may lead to disciplinary action.`, `- This policy is reviewed every ${o.reviewMonths || 12} months, or sooner when laws, tools or risks change. Next review: ${next}.`);
      L.push('', '---', '', '*This policy is a starting template, not legal advice. Have it reviewed by your legal and security teams before adoption.*');
      return L.join('\n') + '\n';
    }
  };

  // ------------------------------------------------- Incident response plan
  // Structure follows NIST SP 800-61 Rev. 3, which maps incident response to
  // the CSF 2.0 Functions.
  const IrPlan = {
    CATEGORIES: [
      ['ransomware', 'Ransomware or destructive malware'],
      ['bec', 'Business email compromise or payment fraud'],
      ['breach', 'Data breach or unauthorized disclosure'],
      ['account', 'Compromised user or admin account'],
      ['malware', 'Malware on a device or server'],
      ['ddos', 'Denial of service or major outage caused by an attack'],
      ['insider', 'Insider misuse'],
      ['supplier', 'Supplier or third-party incident affecting us'],
      ['device', 'Lost or stolen device']
    ],
    ROLES: [
      ['lead', 'Incident lead', 'Runs the response, makes decisions and keeps the timeline'],
      ['deputy', 'Deputy lead', 'Takes over when the lead is unavailable'],
      ['tech', 'IT and security', 'Investigates, contains, collects evidence and restores systems'],
      ['legal', 'Legal and privacy', 'Advises on notification duties, evidence and contracts'],
      ['comms', 'Communications', 'Handles staff, customer and media messages'],
      ['exec', 'Executive sponsor', 'Approves major decisions, spending and external statements']
    ],
    // Severity from a few yes/no facts. Returns 1 (critical) to 4 (low).
    severity({ critical = false, sensitive = false, ransomware = false, spreading = false, users = 0 } = {}) {
      if (ransomware || (critical && (sensitive || spreading))) return 1;
      if (critical || sensitive || spreading || users >= 100) return 2;
      if (users >= 10) return 3;
      return 4;
    },
    SEVERITY: [
      [1, 'Critical', 'Ransomware, or a critical service down with data exposed or the attack spreading'],
      [2, 'High', 'A critical service down, sensitive data exposed, the attack spreading, or 100 or more users affected'],
      [3, 'Medium', 'Contained incident affecting 10 to 99 users or a non-critical system'],
      [4, 'Low', 'Single user or device, no sensitive data, contained']
    ],
    markdown(o) {
      const org = clean(o.org) || 'Our organization';
      const name = k => clean(o[`r_${k}`]) || '[name]';
      const phone = k => clean(o[`p_${k}`]) || '[phone]';
      const cats = IrPlan.CATEGORIES.filter(([k]) => (o.categories || []).includes(k)).map(([, t]) => t);
      const t = o.times || {};
      const effective = longDate(o.effective) || '[effective date]';
      const L = [];
      L.push(`# ${org} Incident Response Plan`, '', `**Effective date:** ${effective}`, `**Next review:** ${longDate(addMonths(o.effective, 12)) || '[review date]'}`, '', 'This plan follows NIST SP 800-61 Rev. 3, which places incident response inside the six CSF 2.0 Functions: Govern, Identify, Protect, Detect, Respond and Recover.');
      L.push('', '## 1. Roles and Responsibilities', '', '| Role | Name | Phone | Responsibility |', '|---|---|---|---|');
      for (const [k, role, job] of IrPlan.ROLES) L.push(`| ${role} | ${name(k)} | ${phone(k)} | ${job} |`);
      L.push('', '## 2. Incident Categories', '', 'This plan covers:', '', ...list(cats.length ? cats : ['[Incident category]']));
      L.push('', '## 3. Severity Levels and Escalation', '', '| Severity | Meaning | Notify the incident lead within | Executive update |', '|---|---|---|---|');
      const exec = ['Immediately', 'Within 4 hours', 'Daily summary', 'Weekly report'];
      IrPlan.SEVERITY.forEach(([n, label, meaning], i) => L.push(`| ${n}. ${label} | ${meaning} | ${clean(t[n]) || '[time]'} | ${exec[i]} |`));
      L.push('', 'When in doubt, choose the higher severity. The incident lead can lower it later.');
      L.push('', '## 4. Detection and Reporting (Detect)', '', `- Anyone who suspects an incident reports it to ${clean(o.report) || '[reporting channel]'}.`, '- Do not turn off, wipe or investigate an affected device on your own. Disconnect it from the network if told to.', '- The first responder records what was seen, when, and on which systems.');
      L.push('', '## 5. Analysis and Containment (Respond)', '', '1. Confirm the incident and set the severity.', '2. Open an incident log with times, actions and decisions.', '3. Contain the spread: isolate devices, disable accounts, block indicators.', '4. Reset credentials that may be exposed, starting with admin accounts.', '5. Decide whether to bring in outside help or notify the insurer.');
      L.push('', '## 6. Evidence Handling', '', '- Preserve logs, disk images and memory before rebuilding systems where possible.', '- Record who collected each item, when, and where it is stored (chain of custody).', '- Store evidence with restricted access. Keep it until legal says it can be released.');
      L.push('', '## 7. Eradication and Recovery (Recover)', '', '- Remove the cause: malware, attacker accounts, persistence and the entry point.', '- Restore from known-good backups and confirm they are clean before reconnecting.', '- Watch restored systems closely for signs of return.', '- The incident lead declares recovery complete.');
      L.push('', '## 8. Communications', '', '- Only the communications lead and executive sponsor speak for the organization.', '- Use a channel the attacker cannot read if email or chat may be compromised.', '- Legal reviews every external message before it is sent.', '- Check legal, regulatory and contract notification deadlines as soon as severity 1 or 2 is declared.');
      L.push('', '## 9. Supplier Coordination', '', `- Outside incident response help: ${clean(o.retainer) || '[firm and 24/7 number]'}`, `- Cyber insurance hotline: ${clean(o.insurer) || '[insurer and policy number]'}`, `- Law enforcement contact: ${clean(o.police) || '[agency and contact]'}`, '- Tell affected suppliers and ask what they need. When a supplier has the incident, ask for a timeline, affected data, and their contact for updates.');
      L.push('', '## 10. Post-Incident Review (Govern and Identify)', '', '- Hold a blameless review within two weeks of closing a severity 1 or 2 incident.', '- Record the timeline, root cause, what worked, what did not, and the cost.', '- Assign owners and dates to each improvement, and update this plan.');
      L.push('', '## 11. Testing and Maintenance', '', '- Run a tabletop exercise at least once a year.', '- Update the contact list whenever a role holder changes.', '- Review this plan every 12 months or after any major incident.');
      L.push('', '---', '', '*This plan is a starting template, not legal advice. Adapt it to your systems, contracts and legal duties.*');
      return L.join('\n') + '\n';
    },
    contactSheet(o) {
      const org = clean(o.org) || 'Our organization';
      const L = [`# ${org} Incident Contact Sheet`, '', `**Report a suspected incident to:** ${clean(o.report) || '[reporting channel]'}`, '', '| Role | Name | Phone |', '|---|---|---|'];
      for (const [k, role] of IrPlan.ROLES) L.push(`| ${role} | ${clean(o[`r_${k}`]) || '[name]'} | ${clean(o[`p_${k}`]) || '[phone]'} |`);
      L.push('', '| External contact | Details |', '|---|---|', `| Incident response help | ${clean(o.retainer) || '[firm and 24/7 number]'} |`, `| Cyber insurance hotline | ${clean(o.insurer) || '[insurer and policy number]'} |`, `| Law enforcement | ${clean(o.police) || '[agency and contact]'} |`);
      L.push('', '**First steps:** do not wipe or switch off affected devices, disconnect from the network if told to, write down what you saw and when, and call the incident lead.');
      return L.join('\n') + '\n';
    }
  };

  // ----------------------------------------------- Vendor risk assessment
  // Domains follow the areas in NIST SP 800-161 Rev. 1 and the NIST supply
  // chain due-diligence guidance. Each is scored 0 to 3 on evidence seen.
  const VendorRisk = {
    DOMAINS: [
      ['data', 'Data access and protection', ['What data will you store or process, and where?', 'How is data encrypted in transit and at rest?', 'How is data returned and deleted at contract end?']],
      ['identity', 'Identity and access', ['Do you support SSO and enforce MFA for staff and customers?', 'How is privileged access approved, logged and reviewed?']],
      ['sdlc', 'Secure development', ['Do you run code review, dependency scanning and security testing before release?', 'Can you provide a software bill of materials?']],
      ['vuln', 'Vulnerability management', ['How quickly are critical vulnerabilities patched?', 'When was your last independent penetration test?']],
      ['resilience', 'Resilience and continuity', ['What are your recovery time and recovery point objectives?', 'When did you last test backup restoration and failover?']],
      ['incident', 'Incident response', ['How soon will you notify us of an incident affecting our data?', 'Have you had a material security incident in the last three years?']],
      ['subs', 'Subcontractors and fourth parties', ['Which subprocessors touch our data, and where are they?', 'How do you assess and monitor them?']],
      ['assurance', 'Assurance evidence', ['Which current audit reports or certifications can you share (for example SOC 2 Type II or ISO/IEC 27001)?', 'What is the scope and date of each?']],
      ['contract', 'Contract controls', ['Will you sign our data processing and security terms?', 'Do you accept audit rights, breach notice deadlines and liability terms?']]
    ],
    SCALE: ['0: No answer or no control', '1: Partial or self-reported only', '2: In place, limited evidence', '3: In place with current independent evidence'],
    inherent({ data = 0, access = 0, criticality = 0 } = {}) {
      const points = data + access + criticality;
      return { points, tier: points >= 6 ? 'High' : points >= 3 ? 'Medium' : 'Low' };
    },
    controls(scores, weights) {
      let sum = 0, total = 0;
      const gaps = [];
      for (const [k, label] of VendorRisk.DOMAINS) {
        const w = weights[k] ?? 1;
        if (w <= 0) continue;
        total += w; sum += (scores[k] / 3) * w;
        if (scores[k] <= 1) gaps.push(label);
      }
      return { percent: total ? Math.round(sum / total * 1000) / 10 : 0, gaps };
    },
    // Follow-up priority combines inherent risk and control strength. It
    // decides how much review a vendor needs, not whether it is "safe".
    priority(tier, percent, criticalGap = false) {
      if (tier === 'High') return percent >= 70 && !criticalGap ? 'Medium' : 'High';
      if (tier === 'Medium') return percent < 50 || criticalGap ? 'High' : percent < 75 ? 'Medium' : 'Low';
      return percent < 50 ? 'Medium' : 'Low';
    },
    questionnaire(vendor) {
      const L = [`# Vendor Security Questionnaire${clean(vendor) ? `: ${clean(vendor)}` : ''}`, '', 'Please answer each question and attach evidence where you can. Answers are scored on this scale:', '', ...list(VendorRisk.SCALE)];
      VendorRisk.DOMAINS.forEach(([, label, qs], i) => { L.push('', `## ${i + 1}. ${label}`, '', ...qs.map(q => `- ${q}`), '- Evidence attached: [yes/no, document name]'); });
      return L.join('\n') + '\n';
    }
  };

  root.StackRowGovernance = { AiPolicy, IrPlan, VendorRisk, addMonths, longDate, wordHtml };
})(typeof window !== 'undefined' ? window : globalThis);
