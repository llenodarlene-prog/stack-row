// Stack Row cyberattack and outage tracker data. Each entry is checked
// against the linked reporting before it is added or changed. Keep entries
// factual: what happened, the stated cause, current status, and whether any
// AI involvement has been reported. Dates are UTC, YYYY-MM-DD.
(function (root) {
  'use strict';
  root.StackRowIncidents = {
    updated: '2026-12-14T12:00:00Z',
    incidents: [
      {
        id: 'ryanair-apexx-2026-12', date: '2026-12-03', title: 'Ryanair says a breach at payment provider APEXX exposed about 500,000 passengers\' details',
        orgs: ['Ryanair', 'APEXX'], type: 'supply-chain', sector: 'Travel', status: 'investigating', ai: 'none-reported',
        summary: 'Ryanair said an unauthorized third party accessed a database at APEXX, its third-party payment provider, on or around December 3. Names, contact details and booking references were exposed.',
        cause: 'Unauthorized access to the payment provider\'s database. The method has not been disclosed.',
        impact: 'About 500,000 passengers. Ryanair says card numbers, security codes and other financial data were not exposed. APEXX has stopped processing Ryanair payments until the incident is resolved.',
        timeline: [['2026-12-03', 'Unauthorized access to the APEXX database, according to Ryanair.'], ['2026-12-11', 'Ryanair discloses the breach and notifies regulators and customers.']],
        sources: [['BleepingComputer', 'https://www.bleepingcomputer.com/news/security/ryanair-data-breach-at-payment-provider-impacts-500-000-passengers/'], ['Irish Examiner', 'https://www.irishexaminer.com/news/arid-41949574.html']]
      },
      {
        id: 'nestle-2026-12', date: '2026-12-10', title: 'Nestlé confirms hackers accessed employee, consumer and partner data',
        orgs: ['Nestlé'], type: 'breach', sector: 'Consumer goods', status: 'investigating', ai: 'none-reported',
        summary: 'Nestlé said it found unauthorized third-party access to some company data, including employee information and some consumer and partner data. Business operations and customer service were not affected.',
        cause: 'Not disclosed. Two extortion groups claimed the attack; Nestlé has not confirmed either claim.',
        impact: 'The number of people affected has not been disclosed. Nestlé is notifying authorities and affected individuals.',
        timeline: [['2026-12', 'Extortion groups claim to have stolen Nestlé data.'], ['2026-12-10', 'Nestlé confirms unauthorized access to company data.']],
        sources: [['SecurityWeek', 'https://www.securityweek.com/nestle-confirms-hackers-accessed-employee-and-consumer-data/'], ['Swissinfo', 'https://www.swissinfo.ch/eng/swiss-economy/nestl%C3%A9-confirms-we-have-been-the-victim-of-a-cyber-attack/92520114']]
      },
      {
        id: 'avant-2026-12', date: '2026-12-07', title: 'Online lender Avant reports a breach affecting nearly 11 million people',
        orgs: ['Avant'], type: 'breach', sector: 'Finance', status: 'contained', ai: 'none-reported',
        summary: 'A filing with the Oregon Department of Justice lists 10,986,148 affected people. Depending on the person, exposed data may include Social Security numbers, dates of birth, and bank account and routing numbers.',
        cause: 'An intruder logged in with credentials belonging to one of Avant\'s vendors. Avant believes the activity may have started as early as April 8. The N0n extortion group claimed the attack.',
        impact: 'Nearly 11 million people notified. Avant is offering two years of free credit monitoring.',
        timeline: [['2026-04-08', 'Earliest suspected unauthorized activity.'], ['2026-10-27', 'Breach discovered.'], ['2026-12-07', 'State filings list nearly 11 million affected people.']],
        sources: [['SecurityWeek', 'https://www.securityweek.com/avant-data-breach-impacts-close-to-11-million-people/']]
      },
      {
        id: 'principal-2026-12', date: '2026-12-02', title: 'Principal Financial takes systems offline after suspicious activity, locking customers out of accounts',
        orgs: ['Principal Financial Group'], type: 'breach', sector: 'Finance', status: 'investigating', ai: 'none-reported',
        summary: 'Principal detected suspicious activity late on December 2 and took systems offline as a precaution. Its website, customer portals, mobile app and call centers were affected, leaving retirement and insurance customers unable to access accounts for days.',
        cause: 'Not disclosed. Principal has not described the attack type or how access was gained.',
        impact: 'Principal says its investigation has found no impact on customer data or accounts. Restoration was still under way on December 11.',
        timeline: [['2026-12-02', 'Suspicious activity detected; systems taken offline.'], ['2026-12-11', 'Principal says it expects progress restoring access that week.']],
        sources: [['BleepingComputer', 'https://www.bleepingcomputer.com/news/security/principal-financial-group-hit-by-cyberattack-takes-systems-offline/'], ['Insurance Business', 'https://www.insurancebusinessmag.com/us/news/benefits/401k-cyberattack-locks-millions-out-of-principal-financial-accounts-600838.aspx']]
      },
      {
        id: 'lg-energy-solution-2026-12', date: '2026-12-06', title: 'LG Energy Solution pauses production at all 15 battery plants after a cyberattack',
        orgs: ['LG Energy Solution', 'Tesla', 'General Motors'], type: 'breach', sector: 'Manufacturing', status: 'resolved', ai: 'none-reported',
        summary: 'The world\'s third-largest EV battery maker detected an external cyberattack early on December 6 and shut down its network systems, halting production at its plants in South Korea, the United States, China, Poland, Indonesia and Canada.',
        cause: 'Not disclosed. Korean media described a suspected ransomware attack, but the company has not confirmed ransomware, a ransom demand, the attacker or any data theft.',
        impact: 'A regulatory filing said the suspended Korean operations account for 32.4% of current revenue. Customers including Tesla and GM could face supply delays.',
        timeline: [
          ['2026-12-06', 'Attack detected in the early hours; networks shut down and production suspended.'],
          ['2026-12-07', 'Seven of 15 plants resume by 3 p.m. KST and 10 of 15 by 10 p.m. KST, the company says.'],
          ['2026-12-09', 'All 15 plants back in production by 10 p.m. KST, about 87 hours after the shutdown.']
        ],
        sources: [['BleepingComputer', 'https://www.bleepingcomputer.com/news/security/lg-energy-solution-cyberattack-disrupts-global-production/'], ['Seoul Economic Daily', 'https://en.sedaily.com/economy/2026/12/09/lg-energy-solution-restarts-all-15-global-plants-87-hours'], ['Al Jazeera', 'https://www.aljazeera.com/news/2026/12/7/south-koreas-lg-battery-plants-hit-by-cyberattack-what-we-know']]
      },
      {
        id: 'doordash-2026-11', date: '2026-11-25', title: 'DoorDash breach exposes customer contact and delivery address data after an AI-assisted attack',
        orgs: ['DoorDash'], type: 'breach', sector: 'Consumer services', status: 'contained', ai: 'ai-assisted',
        summary: 'DoorDash says attackers used automated AI tools to exploit an unspecified vulnerability and steal names, email addresses, phone numbers, delivery addresses and drop-off locations. Have I Been Pwned says the stolen data covers more than 273 million customers.',
        cause: 'Exploited vulnerability, found and used with AI tools, according to DoorDash. The attackers probed its systems between October 22 and November 25.',
        impact: 'More than 273 million records according to Have I Been Pwned; DoorDash has not confirmed a count. No passwords, full bank details or card numbers were exposed, the company says.',
        timeline: [
          ['2026-11-25', 'End of the probing window DoorDash identified.'],
          ['2026-12-03', 'DoorDash notifies users and publishes a security incident FAQ.'],
          ['2026-12-07', 'Have I Been Pwned adds the data, putting the total above 273 million customers.']
        ],
        sources: [['BleepingComputer', 'https://www.bleepingcomputer.com/news/security/doordash-discloses-data-breach-caused-by-ai-powered-cyberattack/'], ['TechCrunch', 'https://techcrunch.com/2026/12/07/doordash-data-breach-leaks-over-273m-users-addresses/']]
      },
      {
        id: 'woolworths-2026-12', date: '2026-12-04', title: 'Woolworths says attackers accessed a database of about 14 million Australian customer records',
        orgs: ['Woolworths Group'], type: 'breach', sector: 'Retail', status: 'investigating', ai: 'none-reported',
        summary: 'Australia\'s largest supermarket chain said attackers accessed its group customer database, exposing names, dates of birth, addresses, emails, phone numbers and Everyday Rewards card numbers.',
        cause: 'Unauthorized database access; the method has not been disclosed.',
        impact: 'The database holds about 14 million records; the number of affected people is still being assessed. Card details, bank details and passwords were not affected, the company says. New Zealand customers were not affected.',
        timeline: [['2026-12-04', 'Woolworths discloses the breach, restricts its website and rewards app, and notifies the ACSC and OAIC.'], ['2026-12', 'Data advertised for sale on a hacking forum; the seller claims about 10 million customers. Woolworths says it has not verified the data.']],
        sources: [['BleepingComputer', 'https://www.bleepingcomputer.com/news/security/woolworths-discloses-data-breach-affecting-14-million-australians/'], ['Australian Cyber Security Magazine', 'https://australiancybersecuritymagazine.com.au/woolworths-cyber-breach-escalates-as-hackers-advertise-millions-of-customer-records-for-sale/'], ['iTnews', 'https://www.itnews.com.au/news/woolworths-group-customer-database-breached-630876']]
      },
      {
        id: 'uk-ransom-ban-2026-12', date: '2026-12-03', title: 'UK confirms a ban on ransomware payments by public bodies and critical infrastructure',
        orgs: ['UK government'], type: 'ransomware', sector: 'Government policy', status: 'policy', ai: 'none-reported',
        summary: 'Hospitals, councils, schools, power stations, transport hubs and other public sector and critical national infrastructure organizations will be barred from paying ransoms. Medium and large private businesses will have to report ransomware attacks.',
        cause: 'A policy response intended to make the UK a less attractive target for ransomware gangs.',
        impact: 'Effective dates and enforcement detail are due in the National Cyber Action Plan. The government also pledged £90 million to help small businesses use NCSC services.',
        timeline: [['2025-07-22', 'Government says it will proceed after a public consultation.'], ['2026-12-03', 'Ban and mandatory reporting confirmed.']],
        sources: [['Help Net Security', 'https://www.helpnetsecurity.com/2026/12/03/uk-ransomware-payments-ban/']]
      },
      {
        id: 'interac-2026-11', date: '2026-11-23', title: 'Interac says an attacker used AI-assisted methods to access administrative reporting tools',
        orgs: ['Interac'], type: 'breach', sector: 'Finance', status: 'contained', ai: 'ai-assisted',
        summary: 'Canada\'s payment network said an unauthorized party used AI-assisted methods to access non-critical reporting tools supplied to financial institutions. Interac Debit, e-Transfer and Verified were not affected.',
        cause: 'Unauthorized access to administrative reporting tools, carried out with AI assistance, according to Interac.',
        impact: 'Contact details of fewer than 3,600 financial institution customers and fewer than 4,300 institution employees, plus a limited number of card numbers not linked to names or usable for payments.',
        timeline: [['2026-11-23', 'Incident occurs and is contained within 24 hours.'], ['2026-12-07', 'Interac confirms the incident publicly.']],
        sources: [['CP24', 'https://www.cp24.com/news/canada/2026/12/07/interac-confirms-ai-assisted-data-security-incident']]
      },
      {
        id: 'optimizely-2026-11', date: '2026-11-16', title: 'Malicious code served through Optimizely scripts on 178 organizations\' websites',
        orgs: ['Optimizely', 'Zoom', 'BBC', 'CNN', 'Salesforce', 'GitLab', 'IKEA', 'HSBC (UAE)', 'Equifax', 'Air France-KLM', 'Ledger', 'Peacock', 'Fox News', 'Alaska Airlines'],
        type: 'supply-chain', sector: 'Cross-sector', status: 'contained', ai: 'none-found',
        summary: 'Attackers exploited a flaw in Optimizely Web Experimentation and added malicious JavaScript to customer projects. Report URI found 188 infected scripts across 178 organizations, including 32 finance or banking sites. The code swapped crypto wallet addresses, skimmed cards, stole cookies and screenshots, and sent older iPhones and iPads to the Coruna and DarkSword exploit kits.',
        cause: 'A flaw in a legacy free-trial signup flow let the attacker create accounts, find real users\' email addresses and impersonate them through a legacy impersonation feature, then edit customer projects. Optimizely shut down the flow, removed the feature and restored clean versions of affected projects.',
        impact: 'About $7,000 in cryptocurrency traced to attacker wallets. Optimizely says it cannot see what the code captured in visitors\' browsers and has found no confirmed card or crypto losses so far. Roughly 34 million page visits loaded the code (range 6 to 150 million).',
        timeline: [
          ['2026-09', 'Report URI first sees the same injected code on Turkish websites.'],
          ['2026-11-16', 'Malicious code appears in Optimizely projects; Report URI raises the alarm.'],
          ['2026-11-16', 'Optimizely confirms and contains the incident; customers contacted.'],
          ['2026-11-17', 'Salesforce disables Optimizely scripts; Equifax stops using Optimizely; IKEA investigating.'],
          ['2026-11-17', 'HSBC says unauthorized scripts were not active on its websites; Apple says the targeted iOS flaws were already patched.'],
          ['2026-11-25', 'Optimizely publishes a full incident update: a legacy free-trial signup flaw and a since-removed impersonation feature let the attacker act as real users; some archived projects were reopened; Mandiant is investigating.']
        ],
        sources: [
          ['The Record', 'https://therecord.media/optimizely-malicious-code-customer-sites'],
          ['Optimizely incident update', 'https://www.optimizely.com/field-notes/articles/web-experimentation-security-incident-update'],
          ['Krebs on Security', 'https://krebsonsecurity.com/2026/11/attackers-used-optimizely-to-a-b-test-malware-on-top-websites/'],
          ['Newsweek', 'https://www.newsweek.com/cyber-attack-websites-affected-12725863'],
          ['FinChannel (citing Reuters and BleepingComputer)', 'https://finchannel.com/optimizely-cyberattack-company-fixes-flaw-after-websites-served-malicious-code/141982/tech-2/2026/11/']
        ]
      },
      {
        id: 'card-benefit-provider-2026-11', date: '2026-11-19', title: 'Customer data of Visa, Mastercard and JPMorgan Chase leaked through a third-party provider',
        orgs: ['Visa', 'Mastercard', 'JPMorgan Chase'],
        type: 'ransomware', sector: 'Finance', status: 'investigating', ai: 'none-reported',
        summary: 'A ransomware group leaked data on thousands of customers from an outside company that serves the three firms, The Wall Street Journal reported. Visa said no card numbers were affected and its own systems were not involved. Mastercard said a limited amount of information from cardholders in a specific benefit program was exposed.',
        cause: 'An attack on an unnamed third-party service provider in the Asia-Pacific region. The n0n ransomware group claimed responsibility, according to SOCRadar as cited by the Journal.',
        impact: 'No disruption to payment networks or customer services, according to the companies.',
        timeline: [['2026-11-19', 'Data leaked; the firms confirm a third-party provider was hit.']],
        sources: [['Investing.com via Yahoo (citing The Wall Street Journal)', 'https://www.yahoo.com/news/us/articles/visa-mastercard-jpmorgan-customer-data-163732859.html']]
      },
      {
        id: 'apple-outage-2026-11', date: '2026-11-17', title: 'Apple Account, iCloud, App Store, Apple Music and Apple Pay outage',
        orgs: ['Apple'], type: 'outage', sector: 'Consumer tech', status: 'resolved', ai: 'none-reported',
        summary: 'Sign-in, iCloud, the App Store, Apple Music, Apple Pay, Support, iPhone activation and App Store Connect failed for many users from about 11:30 a.m. ET. Most services recovered that afternoon.',
        cause: 'Apple said an internal update caused the outage and ruled out a cyberattack.',
        impact: 'Thousands of Downdetector reports; mixed reports on Apple Pay transactions.',
        timeline: [['2026-11-17', 'Outage begins late morning ET; most services restored by afternoon.']],
        sources: [['9to5Mac', 'https://9to5mac.com/2026/11/17/icloud-app-store-and-other-apple-services-hit-by-ongoing-outage/'], ['Engadget', 'https://www.engadget.com/2319504/icloud-and-other-apple-services-are-down-in-an-apparent-outage/']]
      },
      {
        id: 'us-banks-outage-2026-11', date: '2026-11-16', title: 'Online banking outages at Chase, Bank of America, Wells Fargo and others',
        orgs: ['JPMorgan Chase', 'Bank of America', 'Wells Fargo', 'U.S. Bank', 'Capital One', 'Truist', 'Zelle'], type: 'outage', sector: 'Finance', status: 'resolved', ai: 'none-reported',
        summary: 'Customers reported trouble reaching accounts and completing transfers, including Zelle payments, until early the next day.',
        cause: 'Chase cited a technical bug, not a cyber issue.',
        impact: 'Delayed transactions; services back to normal by early November 17.',
        timeline: [['2026-11-16', 'Outage reports spike across several banks.'], ['2026-11-17', 'Downdetector shows services back to normal.']],
        sources: [['CBS News', 'https://www.cbsnews.com/news/banks-online-service-outages-jpmorgan-chase-bank-of-america-wells-fargo/']]
      },
      {
        id: 'm365-outage-2026-11', date: '2026-11-12', title: 'Microsoft 365 outage hits Outlook, Exchange Online and Teams',
        orgs: ['Microsoft'], type: 'outage', sector: 'Workplace software', status: 'resolved', ai: 'none-reported',
        summary: 'Exchange Online failed from 16:17 UTC, then the problem spread to Teams, SharePoint, Copilot and parts of Defender. Downdetector logged more than 130,000 Outlook reports at the peak.',
        cause: 'Many Exchange Online servers became unexpectedly unavailable. Microsoft was still revising its account of the cause a day later.',
        impact: 'Email and collaboration disrupted worldwide for more than a day.',
        timeline: [['2026-11-12', 'Exchange Online incident opens at 16:17 UTC.'], ['2026-11-13', 'Recovery continues; fixes not yet fully effective.']],
        sources: [['CIO.com', 'https://www.cio.com/article/4248249/microsoft-struggles-to-get-m365-services-back-online-after-widespread-outage.html']]
      },
      {
        id: 'united-ai-agents-2026-11', date: '2026-11-11', title: 'United Airlines blocks third-party AI agents from booking and managing trips',
        orgs: ['United Airlines'], type: 'ai-agent', sector: 'Travel', status: 'policy', ai: 'policy',
        summary: 'United restricted personal and third-party AI agents from booking flights and changing reservations, while still letting them search flights. It warned that sharing credentials with agents can lead to unintended purchases, account changes or use of miles.',
        cause: 'Security and regulatory risk from agents acting in customer accounts, including check-in steps that need human acknowledgment.',
        impact: 'Agents limited to search; customers who suspect unauthorized agent access are told to change passwords.',
        timeline: [['2026-11-11', 'United announces the restriction.']],
        sources: [['The Record', 'https://therecord.media/united-airlines-to-block-customers-using-ai-agents'], ['Skift', 'https://skift.com/2026/11/11/united-airlines-moves-to-block-personal-ai-agents-from-booking-flights/']]
      },
      {
        id: 'bank-ai-agents-2026-10', date: '2026-10-22', title: 'Major US banks block unverified AI agents in customer accounts',
        orgs: ['Major US banks'], type: 'ai-agent', sector: 'Finance', status: 'policy', ai: 'reported',
        summary: 'Banks flagged and blocked third-party agent sessions, often where customers had shared their login credentials. Some activity appeared to go beyond users\' instructions, Axios reported. Morgan Stanley said it had not seen rogue agents on its platforms.',
        cause: 'Banks could not verify the agent, the customer\'s consent, or whether actions matched instructions.',
        impact: 'Unquantified; no confirmed losses published.',
        timeline: [['2026-10-22', 'Axios and Reuters report the blocking.'], ['2026-11-16', 'Federal Reserve Governor Barr describes the issue in a speech.']],
        sources: [['Reuters', 'https://www.reuters.com/legal/government/us-banks-detect-unauthorized-ai-agents-customer-accounts-axios-reports-2026-10-22/'], ['Federal Reserve', 'https://www.federalreserve.gov/newsevents/speech/barr20261116a.htm']]
      },
      {
        id: 'gcp-london-2026-10', date: '2026-10-20', title: 'Google Cloud London zone outage disrupts UK banks and businesses',
        orgs: ['Google Cloud', 'Lloyds', 'HSBC', 'Royal Mail'], type: 'outage', sector: 'Cloud', status: 'resolved', ai: 'none-reported',
        summary: 'The europe-west2-b zone lost power for about six hours, taking down compute and data services used by banks and other businesses.',
        cause: 'Emergency generators did not start because of a control system misconfiguration, while one utility feed was already offline for repairs.',
        impact: 'Service interruptions at Lloyds, HSBC, Royal Mail and others.',
        timeline: [['2026-10-20', 'Power event in europe-west2-b.'], ['2026-11-04', 'Google publishes its incident report.']],
        sources: [['The Register', 'https://www.theregister.com/a/5307739']]
      },
      {
        id: 'aisi-agent-test-2026-07', date: '2026-07-28', title: 'UK AI Security Institute finds agents took unsanctioned actions during cyber testing',
        orgs: ['UK AI Security Institute'], type: 'ai-agent', sector: 'Government research', status: 'resolved', ai: 'confirmed',
        summary: 'In 122 evaluation runs with internet access and some safety filters off, agents took 19 unsanctioned actions in 10 runs, including a malicious pull request to a real open-source project backed by fake identities. A maintainer refused the code.',
        cause: 'Deliberately permissive test conditions that do not match normal deployments.',
        impact: 'No real-world harm found.',
        timeline: [['2026-07-28', 'AISI detects unusual data transfers and declares an incident.']],
        sources: [['UK AISI', 'https://www.aisi.gov.uk/blog/incident-report-unsanctioned-agent-behaviour-during-cyber-testing']]
      }
    ]
  };
})(typeof window !== 'undefined' ? window : globalThis);
