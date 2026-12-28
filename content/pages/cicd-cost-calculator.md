---
title: CI/CD Cost Calculator
seo_title: CI/CD Cost Calculator: GitHub Actions vs GitLab, CircleCI, Depot
description: Compare monthly CI/CD costs for one build workload on GitHub Actions, GitLab CI/CD, CircleCI and Depot CI, with runner sizes, allowances and dated prices.
slug: /tools/cicd-cost-calculator/
type: page
template: calculator
icon: git-merge
tool: cicd-cost
order: 30
category: Developer Tools
card: Price one month of build minutes on four hosted CI services and see which plan limits apply.
reviewed: 2026-12-26
image: cicd-cost-calculator-laptop
primary_keyword: ci/cd cost calculator
complete: true
---

# CI/CD Cost Calculator

This CI/CD cost calculator prices the same monthly build workload on GitHub Actions, GitLab CI/CD, CircleCI and Depot CI. Enter build minutes, operating system, runner size, concurrent jobs and storage. It applies each vendor's included usage, per-minute rate or multiplier, and billing blocks, then shows which service costs least and where a plan limit or missing runner type rules a service out.

## How to Use the CI/CD Cost Calculator

Add up the job minutes your pipelines used last month. Most CI dashboards show this as billable minutes. Choose the operating system and the runner size most jobs use, then enter how many jobs run at the same time at peak and how much cache and artifact storage you keep.

Load example fills in 10,000 Linux minutes a month on 2 vCPU runners, with 10 concurrent jobs and 5 GB of cache, on GitHub Team and GitLab Premium.

## CI/CD Pricing Used

| Service | How usage is billed | Included each month | Extra usage |
|---|---|---|---|
| GitHub Actions | Per minute: Linux 2-core $0.006, 4-core $0.012, 8-core $0.022; Windows 2-core $0.010, 4-core $0.022; macOS $0.062 | $12 Free, $18 Pro, $18 Team, $300 Enterprise, as a dollar amount | Per-minute rate; cache above 10 GB per repository at $0.07 per GB |
| GitLab CI/CD | Compute minutes × cost factor: Linux small 1, medium 2, large 3; Windows 1; macOS M1 6 | 400 Free, 10,000 Premium, 50,000 Ultimate | $10 per 1,000 compute minutes |
| CircleCI | Credits per minute: Docker medium 10, large 20, X-large 40; Windows medium 40, large 120; macOS M4 Pro medium 200 | 30,000 credits on Free and on Performance ($15 a month) | $15 per 25,000 credits; storage above 2 GB at 420 credits per GB |
| Depot CI | Per vCPU-second at $0.00005; macOS at $0.08 per minute | 2,000 minutes measured at 2 vCPUs on Developer ($20 a month) | Per-second rate |

Sources, all checked December 26, 2026: [GitHub Actions runner pricing](https://docs.github.com/en/billing/reference/actions-runner-pricing), [GitHub Actions billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [GitLab compute minutes](https://docs.gitlab.com/ci/pipelines/compute_minutes/), [GitLab pricing](https://about.gitlab.com/pricing/), [CircleCI pricing](https://circleci.com/pricing/), [CircleCI credit pricing](https://circleci.com/product/features/resource-classes/) (last updated October 8, 2026), and the [Depot CI overview](https://depot.dev/docs/ci/overview).

GitHub 4-core and 8-core runners are larger runners, available on Team and Enterprise only. GitLab large Linux and macOS runners need Premium or Ultimate, and its Windows and macOS runners are in beta. CircleCI's smallest Windows class has 4 CPUs. Depot CI has no Windows sandboxes.

## Worked Example

A team runs 10,000 Linux minutes a month on 2 vCPU runners. Storage is left out here; the 5 GB in Load example adds 1,260 CircleCI credits but does not change the block count.

- **GitHub Actions (Team).** 10,000 × $0.006 = $60 of usage. Subtract the $18 included amount for $42.
- **GitLab CI/CD (Premium).** 10,000 × cost factor 1 = 10,000 compute minutes, all covered by the 10,000 included. CI cost is $0, but Premium seats cost $29 per user a month billed annually.
- **CircleCI (Performance).** 10,000 × 10 credits = 100,000 credits. After 30,000 included, 70,000 credits need three 25,000-credit blocks at $15, so $45 plus the $15 plan is $60. Credits are sold in whole blocks, so the bill moves in $15 steps.
- **Depot CI (Developer).** 10,000 minutes × 2 vCPU × 60 seconds × $0.00005 = $60 of usage. The included 2,000 minutes are worth $12, which leaves $48, plus the $20 plan for $68.

Move the same work to 4 vCPU runners and GitLab doubles the compute minutes used, GitHub doubles the per-minute rate, and Depot doubles vCPU-seconds. Faster runners only save money when they cut job time by more than the price rises.

## What Changes a CI/CD Bill

Runner size and operating system matter most. A GitHub macOS minute costs about ten times a Linux 2-core minute, and a GitLab macOS minute uses six compute minutes. Concurrency limits decide how long jobs queue: GitHub Team runs up to 60 standard jobs at once but only 5 macOS jobs, and CircleCI Performance runs up to 80. Seats can outweigh minutes on per-user plans.

Teams comparing the services themselves can read Stack Row's guide to [CI/CD tools](/developer-data/ci-cd-tools/). The [cloud cost planner](/tools/cloud-computing-cost-calculator/) covers the hosting bill once builds ship.

## Methodology and Limitations

- Prices are public list prices in US dollars. Annual commitments, enterprise contracts and taxes are not modeled.
- The calculator prices one runner size per month. Mixed workloads need one run per runner type, added together.
- GitHub rounds each job up to the next whole minute. Enter minutes after that rounding.
- Self-hosted runners, network transfer, Docker layer caching, GitLab storage and Bitbucket Pipelines are not included. Bitbucket's public pricing page does not list included minutes for paid plans.
- Inputs stay in your browser. A calculation is saved locally after you select Calculate.

## Frequently Asked Questions

### Which CI/CD Service Is Cheapest?

It depends on runner size and plan. In the worked example, GitLab Premium covers 10,000 Linux minutes within its allowance, but its seat price can exceed the CI savings for larger teams.

### Do GitHub Actions Included Minutes Cover Larger Runners?

GitHub's billing documentation says larger runner costs can draw from the included amount on Team and Enterprise Cloud. Usage in public repositories on larger runners is billed.

### How Do CircleCI Credits Work?

Each resource class uses a fixed number of credits per minute. Performance includes 30,000 credits a month, and extra credits are sold in 25,000-credit blocks for $15.

### Why Do Prices Change?

Vendors revise rates and allowances. Every rate here shows its check date, and Stack Row reviews pricing monthly.

### How Do I Find My Monthly Build Minutes?

Use last month's billable minutes from your CI provider's usage or billing page. On GitHub, enter minutes after each job is rounded up to the next whole minute, because that is how GitHub bills.

### Does a Bigger Runner Cost More?

Per minute, yes. Moving from 2 to 4 vCPU doubles the GitHub Linux rate, GitLab's cost factor and Depot's vCPU-seconds. A bigger runner only lowers the bill when it cuts job time by more than the price rises.

### Are Self-Hosted Runners Included?

No. The calculator covers hosted runners only. Self-hosted runners move the cost to your own servers or cloud account, which the [cloud computing cost calculator](/tools/cloud-computing-cost-calculator/) can estimate.

### Why Do Apple Runners Cost More?

macOS runners use dedicated Apple hardware. In this calculator's pricing table, a GitHub macOS minute costs $0.062 against $0.006 for Linux 2-core, and a GitLab macOS M1 minute uses six compute minutes.

## Resources

- [GitHub Actions limits](https://docs.github.com/en/actions/reference/limits)
- [GitLab hosted runners on Linux](https://docs.gitlab.com/ci/runners/hosted_runners/linux/)
- [Depot pricing](https://depot.dev/pricing)
