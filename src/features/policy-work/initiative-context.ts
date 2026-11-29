import source from './initiatives-v2.6.json';

export const GHG_SOURCE = 'Texas_Executive-Branch_Climate_Initiatives_Tracker_Ranking_2027_v2.6.xlsx';
export const GHG_SHEET = 'Moneyball Probability & ROE';

export interface InitiativeContext {
  mechanism: string;
  moneyFrom: string;
  moneyTo: string;
  accountingNote: string;
  ghgMid: number;
  ghgRiskAdjusted: number;
  keyStakeholders: string;
  sourceRow: number;
}

// Financial descriptions interpret the supplied initiative narratives, not a cost ledger.
// GHG values and key stakeholders reproduce the supplied workbook; risk-adjusted GHG uses its capture-adjusted baseline.
const FINANCIAL_CONTEXT: Record<number, InitiativeContext> = {
  9: {
    mechanism: 'Enabling policy / downstream impact',
    moneyFrom: 'No single funding source: agency appointments enable downstream energy and grid policies.',
    moneyTo: 'Potential benefits reach ratepayers and communities through those downstream policies.',
    accountingNote: 'An umbrella impact, not a new appropriation or independent savings pool; overlaps other initiatives.',
    ghgMid: 18,
    ghgRiskAdjusted: 12.956625,
    keyStakeholders: 'Executive Lead: Gov.-elect Gina Hinojosa (direct appointment power).\nLegislative Watchpoints: Senate Nominations Committee & 2/3 Texas Senate confirmation vote (19-12 GOP majority); recess/interim appointment timing is critical.',
    sourceRow: 12,
  },
  1: {
    mechanism: 'Avoided grid costs / bill relief',
    moneyFrom: 'Potentially reduced transmission cost recovery and retail pricing penalties; the directive itself does not allocate funds.',
    moneyTo: 'Residential ratepayers and small businesses retain money otherwise paid through electricity bills.',
    accountingNote: 'Enables tariff and consumer-protection actions; benefits may overlap those initiatives.',
    ghgMid: 6.5,
    ghgRiskAdjusted: 5.1699375,
    keyStakeholders: 'Executive Lead: Gov.-elect Gina Hinojosa (unilateral executive directive).\nLegislative Champions/Watchpoints: House State Affairs & Energy Resources leadership (grid affordability oversight hearings) + Lt. Gov.-elect Vikki Goodwin providing political air cover.',
    sourceRow: 13,
  },
  10: {
    mechanism: 'Conditional incentives',
    moneyFrom: 'Existing EDT grants and JETI tax incentives, conditioned on clean power, water safeguards, and curtailment.',
    moneyTo: 'Qualifying project applicants receive incentives; communities and ratepayers receive potential indirect benefits.',
    accountingNote: 'Incentive allocation / tax relief is not the same as recurring bill savings; no cost breakdown is supplied.',
    ghgMid: 5.5,
    ghgRiskAdjusted: 3.7389,
    keyStakeholders: 'Executive Lead: Gov.-elect Gina Hinojosa & EDT Executive Director.\nLegislative Watchpoints: House Ways & Means / Trade & Workforce Development (monitors JETI Ch. 403 tax incentives) and local economic development boards.',
    sourceRow: 14,
  },
  2: {
    mechanism: 'Cost allocation / avoided grid costs',
    moneyFrom: 'Large-load and data-center applicants fund dedicated upgrades rather than shifting those costs to other ratepayers.',
    moneyTo: 'Grid upgrade funding flows to infrastructure providers; other ratepayers avoid a share of bill charges.',
    accountingNote: 'Shifts who pays; avoided ratepayer costs are not necessarily a reduction in total system spending.',
    ghgMid: 8.5,
    ghgRiskAdjusted: 4.72971875,
    keyStakeholders: 'Executive Lead: PUCT Commissioners & ERCOT.\nLegislative Watchpoints: Senate Business & Commerce (e.g., Sen. Charles Schwertner) & House State Affairs—hyperscalers and transmission utilities may push for legislative preemption or budget riders.',
    sourceRow: 16,
  },
  3: {
    mechanism: 'Peak savings / market payments',
    moneyFrom: 'Potentially avoided wholesale peak purchases, plus wholesale or utility payments for battery dispatch.',
    moneyTo: 'Ratepayers may benefit from lower costs; participating battery owners and aggregators receive dispatch revenue.',
    accountingNote: 'Battery investment, operating costs, and payment allocations are not itemized or subtracted.',
    ghgMid: 3.2,
    ghgRiskAdjusted: 2.2568,
    keyStakeholders: 'Executive Lead: PUCT Commissioners, ERCOT & Municipal Utilities (Austin Energy, CPS Energy).\nLegislative Champions/Watchpoints: House State Affairs & Energy Resources (distributed generation/reliability champions) + House Public Education (K-12 school revenue).',
    sourceRow: 15,
  },
  4: {
    mechanism: 'Revolving loans / federal receipts',
    moneyFrom: 'SECO LoanSTAR revolving funds provide bridge loans; IRS Direct Pay receipts repay the bridge portion.',
    moneyTo: 'Schools and cities fund eligible solar and battery projects; repayment replenishes the lending fund.',
    accountingNote: 'Deployed loan capital and federal receipts are not recurring savings; eligibility and costs require separate review.',
    ghgMid: 1.1,
    ghgRiskAdjusted: 0.9452025,
    keyStakeholders: 'Executive Lead: Comptroller-elect Sarah Eckhardt & SECO Director.\nLegislative Champions/Watchpoints: House Public Education & House Appropriations (bipartisan rural/suburban ISD property tax relief); minimal blocker risk because LoanSTAR is an existing revolving fund.',
    sourceRow: 17,
  },
  5: {
    mechanism: 'Consumer bill relief',
    moneyFrom: 'Reduced bill-credit penalties and pricing charges otherwise collected by retail electric providers.',
    moneyTo: 'Households, renters, and seniors retain more of their electricity-bill spending.',
    accountingNote: 'A shift from provider revenue to consumer savings, not a state grant or tax receipt.',
    ghgMid: 1.4,
    ghgRiskAdjusted: 0.70875,
    keyStakeholders: 'Executive Lead: PUCT Commissioners (consumer protection rulemaking).\nLegislative Watchpoints: Senate Business & Commerce & House State Affairs—REP trade associations and brokers will lobby heavily for legislative intervention.',
    sourceRow: 20,
  },
  11: {
    mechanism: 'Co-funding / utility coordination',
    moneyFrom: 'Proposed coordination of SECO/TDEM resources and municipal utility programs; funding shares are not specified.',
    moneyTo: 'Schools and neighborhood resilience hubs receive project support; utility customers may benefit from VPP services.',
    accountingNote: 'Combines project support and downstream savings; no appropriation or allocation schedule is supplied.',
    ghgMid: 1.8,
    ghgRiskAdjusted: 1.55952,
    keyStakeholders: 'Executive Lead: Gov.-elect Gina Hinojosa, Comptroller/SECO, Austin Energy & CPS Energy.\nLegislative Champions/Watchpoints: Austin, San Antonio, Houston & Dallas House delegations + House Urban Affairs (municipal utility authority insulates compact from state preemption).',
    sourceRow: 18,
  },
  7: {
    mechanism: 'Captured gas / private investment',
    moneyFrom: 'Operator and compute-builder investment, recovered through productive use of gas otherwise flared; proposed tax certification supports existing incentives.',
    moneyTo: 'Gas producers and compute operators receive economic value; nearby communities may receive air-quality benefits.',
    accountingNote: 'Private revenue and grid relief are not public receipts; equipment and fuel costs are not deducted.',
    ghgMid: 6.8,
    ghgRiskAdjusted: 4.764675,
    keyStakeholders: 'Executive Lead: TCEQ Chair, RRC Commissioner-elect Jon Rosenthal & Comptroller-elect Sarah Eckhardt.\nLegislative Bipartisan Cover: Senate Natural Resources (e.g., Sen. Kevin Sparks, Midland) & House Energy Resources—Permian operator support provides strong bipartisan protection.',
    sourceRow: 19,
  },
  12: {
    mechanism: 'Existing grants / fleet savings',
    moneyFrom: 'Existing Volkswagen Settlement (TxVEMP) and TERP clean-transportation grant programs.',
    moneyTo: 'School districts, transit agencies, and eligible fleet operators receive grants for cleaner vehicles.',
    accountingNote: 'Grant deployment is not the same as annual operating savings; vehicle costs and savings are not separated.',
    ghgMid: 1.2,
    ghgRiskAdjusted: 0.8586,
    keyStakeholders: 'Executive Lead: TCEQ Commissioners & Executive Director.\nLegislative Watchpoints: House Environmental Regulation, Senate Natural Resources & House Appropriations / Senate Finance (monitor TERP/TxVEMP budget riders).',
    sourceRow: 21,
  },
  13: {
    mechanism: 'Avoided procurement costs',
    moneyFrom: 'Reduced engineering, bidding, and other soft costs in school and local-government procurement.',
    moneyTo: 'School districts and counties retain project-budget savings; vendors receive contract payments.',
    accountingNote: 'Avoided procurement expense, not a new funding source; project capital costs remain.',
    ghgMid: 0.65,
    ghgRiskAdjusted: 0.54834,
    keyStakeholders: 'Executive Lead: Comptroller-elect Sarah Eckhardt (SmartBuy/DIR) & TASB BuyBoard.\nLegislative Champions/Watchpoints: House Public Education & House County Affairs (rural school district & county cost-savings champions).',
    sourceRow: 22,
  },
  15: {
    mechanism: 'Premium credits / mitigation grants',
    moneyFrom: 'Proposed insurer premium discounts paired with TDEM mitigation grants; amounts and funding shares are unspecified.',
    moneyTo: 'Eligible homeowners receive premium relief and potential mitigation support.',
    accountingNote: 'Discounts depend on actuarial guidance and insurer participation; retrofit costs are not subtracted.',
    ghgMid: 0.45,
    ghgRiskAdjusted: 0.1828125,
    keyStakeholders: 'Executive Lead: TDI Commissioner & TDEM Chief.\nLegislative Watchpoints: House Insurance & Senate Business & Commerce—property insurance lobby resists rate-filing mandates.',
    sourceRow: 23,
  },
  14: {
    mechanism: 'Remediation funding',
    moneyFrom: 'Federal IIJA orphaned-well funds and existing RRC plugging programs, with proposed bonding enforcement.',
    moneyTo: 'Plugging contractors perform remediation; nearby landowners and communities receive potential environmental benefits.',
    accountingNote: 'Remediation spending and environmental benefits are distinct; no net-cost valuation is supplied.',
    ghgMid: 4.2,
    ghgRiskAdjusted: 2.3205,
    keyStakeholders: 'Executive Lead: RRC Commissioner-elect Jon Rosenthal (1-of-3 commission seat).\nLegislative Watchpoints: House Energy Resources & Senate Natural Resources (oversight of federal IIJA plugging funds and SB 1150 bonding enforcement).',
    sourceRow: 24,
  },
  8: {
    mechanism: 'Recovered public royalties',
    moneyFrom: 'Productive use of state-lease gas otherwise flared or vented, under tightened lease-extension conditions.',
    moneyTo: 'State mineral royalty beneficiaries, including the Permanent School Fund, and gas operators receive potential value.',
    accountingNote: 'Royalty recovery is distinct from bill savings; capture equipment and connection costs are not deducted.',
    ghgMid: 2.6,
    ghgRiskAdjusted: 1.94701,
    keyStakeholders: 'Executive Lead: Land Commissioner-elect Benjamin Flores (direct GLO mineral-lease authority).\nLegislative Champions/Watchpoints: House Public Education (Permanent School Fund royalty revenue for K-12 schools shields GLO enforcement from upstream pushback).',
    sourceRow: 25,
  },
  6: {
    mechanism: 'Avoided delays / bill savings',
    moneyFrom: 'Reduced interconnection delays, study fees, and potentially more favorable storage tariffs; projects still need financing.',
    moneyTo: 'Schools and municipal facilities retain potential project and electricity-bill savings.',
    accountingNote: 'No new funding pool; benefits may overlap loan and VPP initiatives, and project costs are not deducted.',
    ghgMid: 0.55,
    ghgRiskAdjusted: 0.33985875,
    keyStakeholders: 'Executive Lead: PUCT Commissioners & Municipal Utilities.\nLegislative Champions/Watchpoints: House State Affairs & House Public Education (school construction/facility cost advocates); watch TDU utility pushback.',
    sourceRow: 26,
  },
};

export const INITIATIVE_CONTEXT: Record<number, InitiativeContext> = Object.fromEntries(source.map((record) => {
  const financial = FINANCIAL_CONTEXT[record.id] ?? (record.id === 16 ? {
    mechanism: 'Avoided transmission costs / cost allocation',
    moneyFrom: 'Avoided speculative transmission rate-basing; triggering large loads fund dedicated infrastructure costs.',
    moneyTo: 'Ratepayers retain potential bill savings; infrastructure providers receive upgrade funding from the responsible loads.',
    accountingNote: 'Avoided costs and allocation changes can overlap the large-load tariff initiative; GETs and BESS investment costs are not subtracted.',
  } : {
    mechanism: 'Wholesale savings / avoided interconnection delays',
    moneyFrom: 'Lower wholesale clearing prices, reduced renewable curtailment, and avoided distribution upgrade delays; funding for GETs and generation is not itemized.',
    moneyTo: 'Electricity consumers receive potential cost relief; clean generators, school/commercial hosts, and developers benefit from faster energization.',
    accountingNote: 'Not a new grant or guaranteed bill reduction; equipment, interconnection, and compliance costs are not deducted, and benefits may overlap other grid initiatives.',
  });
  return [record.id, { ...financial, ghgMid: record.ghgMid, ghgRiskAdjusted: record.ghgRiskAdjusted, keyStakeholders: record.keyStakeholders, sourceRow: record.sourceRow }];
}));

export function formatGhg(value: number | undefined) {
  return value === undefined ? 'Not supplied' : value.toFixed(2);
}