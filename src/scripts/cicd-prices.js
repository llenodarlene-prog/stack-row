// CI/CD list prices used by the CI/CD cost calculator. All values come from the
// vendors' official pricing and documentation pages, checked 2026-12-26. Update
// every rate and the dates together.
(function (root) {
  'use strict';
  root.StackRowCicdPrices = {
    checked: '2026-12-26',
    github: {
      source: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
      // USD per minute. Larger runners (more than 2 cores) need Team or Enterprise.
      rates: { linux: { 2: 0.006, 4: 0.012, 8: 0.022 }, windows: { 2: 0.010, 4: 0.022 }, macos: { std: 0.062 } },
      included: { free: 12, pro: 18, team: 18, enterprise: 300 },
      larger: ['team', 'enterprise'],
      concurrency: { free: 20, pro: 40, team: 60, enterprise: 500 },
      macConcurrency: { free: 5, pro: 5, team: 5, enterprise: 50 },
      cacheFreeGb: 10, cachePerGb: 0.07
    },
    gitlab: {
      source: 'https://docs.gitlab.com/ci/pipelines/compute_minutes/',
      // Cost factor multiplies runner minutes into compute minutes.
      factors: { linux: { 2: 1, 4: 2, 8: 3 }, windows: { 2: 1 }, macos: { std: 6 } },
      paidOnly: { linux: [8], macos: ['std'] },
      included: { free: 400, premium: 10000, ultimate: 50000 },
      packMinutes: 1000, packPrice: 10
    },
    circleci: {
      source: 'https://circleci.com/product/features/resource-classes/',
      sourceDate: '2026-10-08',
      // Credits per minute on the Performance plan.
      credits: { linux: { 2: 10, 4: 20, 8: 40 }, windows: { 4: 40, 8: 120 }, macos: { std: 200 } },
      base: 15, includedCredits: 30000, blockCredits: 25000, blockPrice: 15,
      storageFreeGb: 2, storageCreditsPerGb: 420,
      concurrency: 80, macConcurrency: 15, freeConcurrency: 30
    },
    depot: {
      source: 'https://depot.dev/docs/ci/overview',
      // Developer plan: $20 a month includes 2,000 minutes measured at 2 vCPUs.
      base: 20, includedMinutes: 2000, includedVcpu: 2, perVcpuSecond: 0.00005,
      linux: [2, 4, 8], macPerMinute: 0.08
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
