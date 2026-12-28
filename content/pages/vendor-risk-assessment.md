---
title: Vendor Risk Assessment
seo_title: Vendor Risk Assessment Template and Scorecard | Stack Row
description: Score a vendor's security risk across nine domains, set follow-up priority from inherent risk and control evidence, and download a vendor questionnaire.
slug: /tools/vendor-risk-assessment/
type: page
template: calculator
icon: shield
tool: vendor-risk-assessment
order: 37
category: Cybersecurity
card: Score a vendor's security controls and download a ready-to-send questionnaire.
reviewed: 2026-12-16
primary_keyword: vendor risk assessment template
complete: true
---

# Vendor Risk Assessment

This vendor risk assessment template gives you a security questionnaire to send to a supplier and a scorecard to review the answers. It covers nine domains: data protection, identity and access, secure development, vulnerability management, resilience, incident response, subcontractors, assurance evidence and contract controls. The result is a follow-up priority that tells you how much review the vendor needs.

## How to Use the Vendor Risk Assessment

Describe the vendor: the data it will handle, its access to your systems and how critical the service is. Download the questionnaire and send it to the vendor. When the answers arrive, score each domain from 0 to 3 based on the evidence you saw.

Select Score vendor to see the inherent risk, the control score and the follow-up priority. Download the scorecard as a CSV to keep with your records. Load example scores a fictional HR software vendor.

## How the Score Works

**Inherent risk** is the risk before any controls. Data handled scores 0 to 3, system access 0 to 3, and business criticality 0 to 2. A total of 6 or more is high, 3 to 5 is medium, and below 3 is low.

**Control score** is the weighted average of the domain scores, shown as a percentage of the maximum of 3. Each domain has a weight of 1 by default. You can raise a domain's weight or set it to 0 to leave it out.

**Follow-up priority** combines the two:

| Inherent risk | Control score | Follow-up priority |
|---|---|---|
| High | 70% or more | Medium |
| High | Below 70% | High |
| Medium | 75% or more | Low |
| Medium | 50% to 74% | Medium |
| Medium | Below 50% | High |
| Low | 50% or more | Low |
| Low | Below 50% | Medium |

A score of 0 in data protection, identity or incident response raises a medium- or high-risk vendor to high priority, whatever the average.

## Worked Example

An HR software vendor handles regulated personal data (3), has read-only access (1) and is of medium criticality (1). Its inherent risk is 5 points, so medium. It scores 3, 2, 1, 2, 2, 1, 1, 3 and 2 across the nine domains, an average of 1.89 out of 3, or 63%. Medium inherent risk with a 63% control score gives medium follow-up priority. Secure development, incident response and subcontractors scored 1, so they are listed as gaps to resolve before signing.

## Where the Domains Come From

The domains follow the supplier risk practices in [NIST SP 800-161 Rev. 1](https://csrc.nist.gov/pubs/sp/800/161/r1/upd1/final), updated in November 2024, and NIST's due-diligence quick-start guide for supply chain risk. The scoring scale rewards independent evidence, such as a current audit report, over self-reported answers.

## Pair It With the Buying Process

Security review works best inside procurement. The [software RFP builder](/tools/software-rfp-builder/) adds security questions to your RFP, and the [incident response plan builder](/tools/incident-response-plan-builder/) records which suppliers to call during an incident. For a common high-risk purchase, compare the [password managers for companies](/cybersecurity/password-managers-for-companies/) we review.

## Methodology and Limitations

- The result is a structured review aid, not a certification or a universal risk rating. Two reviewers can score the same evidence differently, so agree on what each score means first.
- Thresholds are a starting point. Adjust weights to match your regulatory duties.
- A vendor's answers can be wrong or out of date. Ask for evidence and reassess at renewal.
- Scores are worked out in your browser. The vendor name never goes into a share link.

## Frequently Asked Questions

### What Is a Vendor Risk Assessment?

It is a review of the security, privacy and resilience risks a supplier brings, based on the data it handles, its access to your systems and the evidence of its controls.

### How Often Should Vendors Be Reassessed?

High-priority vendors at least yearly and at renewal, others every two to three years or when the service changes.

### Is a SOC 2 Report Enough?

It is strong evidence, but check its scope, date and exceptions, and still review contract terms, subprocessors and incident notification commitments.

### What Should Happen After a High Priority Result?

Ask the vendor to fix or explain each gap, add contract terms that cover the risk, limit the data or access you share, or choose another vendor.

### How Is Inherent Risk Scored?

Data handled scores 0 to 3, system access 0 to 3 and business criticality 0 to 2. A total of 6 or more is high, 3 to 5 is medium, and below 3 is low.

### Can One Weak Domain Change the Result?

Yes. A score of 0 in data protection, identity or incident response raises a medium- or high-risk vendor to high priority, whatever its average control score.

## Resources

- [NIST SP 800-161 Rev. 1: Cybersecurity supply chain risk management practices](https://csrc.nist.gov/pubs/sp/800/161/r1/upd1/final)
- [NIST SP 1326: Cybersecurity supply chain due diligence quick-start guide](https://www.nist.gov/publications/nist-cybersecurity-supply-chain-management-due-diligence-assessment-quick-start-guide)
