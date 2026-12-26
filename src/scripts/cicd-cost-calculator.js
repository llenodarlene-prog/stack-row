// CI/CD cost calculator interface. Formulas live in tool-formulas.js and dated
// vendor rates in cicd-prices.js.
(function () {
  'use strict';
  const { Cicd } = window.StackRowFormulas;
  const P = window.StackRowCicdPrices;
  const T = window.StackRowTool;
  if (!Cicd || !P || !T) return;
  const usd = v => `$${T.formatNumber(v, 2)}`;
  T.mount({
    icon: 'git-merge',
    name: 'CI/CD Cost Calculator', file: 'cicd-cost', storeKey: 'stackrow:cicd:v1',
    example: { values: { minutes: '10000', os: 'linux', vcpu: '2', concurrency: '10', cache: '5', ghplan: 'team', gltier: 'premium' } },
    compute(c, { viz }) {
      const minutes = c.number('minutes', { required: true, label: 'build minutes', max: 1e8 });
      const concurrency = c.number('concurrency', { fallback: 1, max: 1e4 });
      const cacheGb = c.number('cache', { max: 1e6 });
      if ([minutes, concurrency, cacheGb].some(Number.isNaN)) return null;
      const os = c.value('os') || 'linux', vcpu = Number(c.value('vcpu') || 2);
      const r = Cicd.estimate(P, { minutes, os, vcpu, concurrency, cacheGb, githubPlan: c.value('ghplan') || 'team', gitlabTier: c.value('gltier') || 'premium' });
      const priced = r.providers.filter(p => p.available);
      const plural = (n, word) => `${n} extra ${word}${n === 1 ? '' : 's'}`;
      const detail = p => p.id === 'github' ? `${usd(p.usage)} of usage, ${usd(p.included)} included${p.storage ? `, ${usd(p.storage)} cache storage` : ''}`
        : p.id === 'gitlab' ? `${T.formatNumber(p.computeMinutes, 0)} compute minutes, ${T.formatNumber(p.included, 0)} included, ${plural(p.packs, 'pack')}`
        : p.id === 'circleci' ? `$${P.circleci.base} plan, ${T.formatNumber(p.credits, 0)} credits, ${plural(p.blocks, 'block')}`
        : `$${P.depot.base} plan, ${usd(p.usage)} of usage, ${usd(p.included)} included`;
      const metrics = [
        ...(r.cheapest ? [['Lowest list cost', `${r.cheapest.name}: ${usd(r.cheapest.total)}`, 'CI charges only, before seats and tax', true]] : []),
        ...priced.map(p => [p.name, usd(p.total), detail(p)])
      ];
      const lines = [
        ...r.providers.filter(p => !p.available).map(p => `${p.name} is not priced here: ${p.reason}.`),
        ...priced.filter(p => p.overLimit).map(p => `${p.name} runs at most ${p.limit} of these jobs at once on this plan, so jobs above that queue.`),
        ...priced.filter(p => p.freeEligible).map(p => `${p.name}'s Free plan also covers this usage (${T.formatNumber(P.circleci.includedCredits, 0)} credits, 30 concurrent jobs).`),
        'GitLab charges per user seat as well. GitLab Premium is $29 per user a month billed annually, which is not added here.',
        `Rates from vendor pricing pages, checked ${P.checked}. Networking, Docker layer caching and taxes are excluded.`
      ];
      return {
        nodes: priced.length ? [viz.bars('Monthly CI cost by provider', priced.map(p => ({ label: p.name, value: p.total, display: usd(p.total) })), { highlight: priced.indexOf(r.cheapest) })] : [],
        metrics, lines,
        warning: priced.length ? '' : 'No provider offers a hosted runner for this combination.',
        inputs: [['Build minutes', T.formatNumber(minutes, 0)], ['Operating system', os], ['Runner size', os === 'macos' ? 'Standard macOS' : `${vcpu} vCPU`], ['Concurrent jobs', T.formatNumber(concurrency, 0)], ['Storage GB', T.formatNumber(cacheGb, 1)]],
        outputs: r.providers.map(p => [`${p.name} (USD per month)`, p.available ? usd(p.total) : 'Not available'])
      };
    }
  });
})();
