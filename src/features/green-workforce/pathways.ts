// Career ladders, copied from the Pathways sheet of the job database rev13 (Austin). Pay is the posted starting figure; null means no pay figure found.
import type { Tag } from './data';
export interface LadderStep { step: string; pay: number | null; basis: string; entry: string; tag: Tag; link: string }
export interface Ladder { name: string; steps: LadderStep[] }
export const LADDERS: Ladder[] = [
 {
  "name": "PEC lineworker",
  "steps": [
   {
    "step": "Pre-apprenticeship (paid cohort)",
    "pay": 22.0,
    "basis": "Program pay",
    "entry": "Meets lineworker apprentice 1A minimums: HS diploma or equivalent, driver's license",
    "tag": "S",
    "link": "https://mypec.com/?p=8106"
   },
   {
    "step": "Apprentice 1A (Kyle)",
    "pay": 26.79,
    "basis": "Starting base pay",
    "entry": "HS diploma; Texas CDL required to progress",
    "tag": "S",
    "link": "https://jobs.mypec.com/job/Kyle-Lineworker-Apprentice-1A-TX-78640/1338806400"
   },
   {
    "step": "Apprentice 1B (Junction)",
    "pay": 29.16,
    "basis": "Starting base pay",
    "entry": "Completed DOL-approved Apprenticeship level 1A",
    "tag": "S",
    "link": "https://jobs.mypec.com/job/Junction-Lineworker-Apprentice-1B-TX-76849/1402567200/"
   },
   {
    "step": "Apprentice 3 (Bertram, Liberty Hill)",
    "pay": 37.73,
    "basis": "Minimum starting base pay",
    "entry": "Completed DOL-approved apprenticeship level 2; Texas Class A CDL",
    "tag": "S",
    "link": "https://jobs.mypec.com/job/Bertram-Lineworker-Apprentice-3-TX-78605/1349158700"
   },
   {
    "step": "Journeyworker (Kyle)",
    "pay": 41.67,
    "basis": "Minimum starting base pay",
    "entry": "DOL journeyman lineman; Class A CDL",
    "tag": "S",
    "link": "https://jobs.mypec.com/job/kyle-journeyworker-(dol-journeyman-lineman)-tx-78640/1404414500"
   }
  ]
 },
 {
  "name": "Electrician (Texas licenses)",
  "steps": [
   {
    "step": "Electrical apprentice license",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "No exam; apply online to TDLR; works under a licensed electrician",
    "tag": "S",
    "link": "https://www.tdlr.texas.gov/electricians/apply/individuals/apprentice-electrician.htm"
   },
   {
    "step": "Journeyman electrician license (pay: Sunrun posting)",
    "pay": 33.55,
    "basis": "Posted minimum; range $33.55 to $44.73",
    "entry": "8,000 hours of on-the-job training under a master electrician (early exam allowed at 7,000 hours), then the exam",
    "tag": "S",
    "link": "https://www.tdlr.texas.gov/electricians/forms/elc-lic-005-journeyman-electrician-license-application.pdf ; https://careers.sunrun.com/job/austin/journeyman-electrician/21632/94784792208"
   },
   {
    "step": "Electrical foreperson (Sunrun)",
    "pay": 34.0,
    "basis": "Posted minimum; range $34 to $45",
    "entry": "Not recorded. Placed above journeyman by job title only; the employer has not confirmed the order",
    "tag": "D",
    "link": "https://builtin.com/job/electrical-foreperson/9275836"
   },
   {
    "step": "Master electrician license",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "Held a journeyman license at least 2 years and 12,000 hours of on-the-job training under a master electrician; exam",
    "tag": "S",
    "link": "https://www.tdlr.texas.gov/electricians/apply/individuals/master-electrician.htm ; https://www.tdlr.texas.gov/electricians/forms/elc-lic-007-master-electrician-application.pdf"
   }
  ]
 },
 {
  "name": "HVAC (Texas licenses)",
  "steps": [
   {
    "step": "Registered technician",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "At least 16 years old; works under a licensed A/C contractor; registration valid 1 year",
    "tag": "S",
    "link": "https://www.tdlr.texas.gov/acr/technician-apply.htm"
   },
   {
    "step": "Employer apprentice or intern role (Trane, Austin)",
    "pay": 18.0,
    "basis": "Posted pay for the summer intern; the apprentice posting shows no pay",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://career.io/job/hvac-technician-summer-intern-austin-trane-technologies-6da3da8e21e84f1139b343e66c52c51c ; https://ttcareers.referrals.selectminds.com/jobs/hvac-technician-apprentice-austin-tx-79052"
   },
   {
    "step": "Certified technician",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "24 months of A/C work under a licensed contractor, or a TDLR-approved program of 2,000 hours of instruction and practical work",
    "tag": "S",
    "link": "https://www.tdlr.texas.gov/acr/certified-tech-apply.htm"
   },
   {
    "step": "City of Austin Airport HVAC Technician",
    "pay": 27.41,
    "basis": "Minimum of the City pay range ($27.41 to $33.30)",
    "entry": "Not recorded. Order against the license steps not confirmed",
    "tag": "S",
    "link": "https://services.austintexas.gov/hr/jobdesc/job_title_pay.cfm"
   },
   {
    "step": "Contractor license",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "48 months of practical experience in the past 72 months, or a certified technician for 12 months plus 36 months of experience in the past 48, or an approved A/C degree or certification; exam",
    "tag": "S",
    "link": "https://www.tdlr.texas.gov/acr/contractor-apply.htm"
   }
  ]
 },
 {
  "name": "Solar field (across employers)",
  "steps": [
   {
    "step": "Entry installation technician (Earth Smart Solar)",
    "pay": 17.0,
    "basis": "Posted minimum; range $17 to $19",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://www.monster.com/job-openings/solar-installation-technician-austin-tx--0810af8b-ddfe-4d6b-a71c-b816ca5f1f66"
   },
   {
    "step": "Solar installer (Freedom Solar Power)",
    "pay": 20.5,
    "basis": "Posted minimum; range $20.50 to $27.25",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://jobs.lever.co/freedomsolarpower/52b30079-d8e8-4e6c-9b96-3b75dcf8133a"
   },
   {
    "step": "Crew lead solar installer (Freedom Solar Power)",
    "pay": 23.25,
    "basis": "Posted minimum; range $23.25 to $31.50",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://www.ziprecruiter.com/co/freedom-power/Jobs/Solar"
   },
   {
    "step": "Solar foreperson (Sunrun)",
    "pay": 30.51,
    "basis": "Posted minimum; range $30.51 to $40.67",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://jobs.accel.com/companies/sunrun/jobs/73268413-solar-foreperson"
   }
  ]
 },
 {
  "name": "Water operations (Austin)",
  "steps": [
   {
    "step": "Water operator Class D license (TCEQ)",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "High school diploma or equivalent; no work experience; 22 hours of training; exam. Check current TCEQ rules",
    "tag": "S",
    "link": "https://www.sos.state.tx.us/texreg/archive/August142026/tables-and-graphics/202603247-1.pdf"
   },
   {
    "step": "Water Treatment Operations and Maintenance Technician Associate (City of Austin)",
    "pay": 24.19,
    "basis": "Posted minimum; range $24.19 to $27.94",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://www.simplyhired.com/job/IU1fLO5v18O2lgEcWGCiu76zwxRCg6l1dGC-9sEp8vTRLXPjVib5sg"
   },
   {
    "step": "Water Treatment Operations and Maintenance Technician Assistant (City pay range)",
    "pay": 27.41,
    "basis": "Minimum of the City pay range ($27.41 to $33.30)",
    "entry": "Not recorded. Whether this step follows Associate is not confirmed",
    "tag": "S",
    "link": "https://services.austintexas.gov/hr/jobdesc/job_title_pay.cfm"
   }
  ]
 },
 {
  "name": "Power engineer (ERCOT)",
  "steps": [
   {
    "step": "Engineer Development Program, entry level",
    "pay": null,
    "basis": "No pay figure found",
    "entry": "Not recorded",
    "tag": "S",
    "link": "https://www.ercot.com/careers/programs/edp"
   },
   {
    "step": "Real Time Power Engineer, shift",
    "pay": 39.59,
    "basis": "Posted minimum $82,344 a year divided by 2,080 hours; range to $131,720",
    "entry": "Not recorded",
    "tag": "D",
    "link": "https://www.careerbuilder.com/job-details/real-time-power-engineer-shift-taylor-tx--69d00eaf-2f9f-48c9-9de8-799676dcafc0"
   },
   {
    "step": "Power Systems Engineer Sr, Dynamic Studies",
    "pay": 47.65,
    "basis": "Posted minimum $99,111 a year divided by 2,080 hours; range to $168,446",
    "entry": "Not recorded. Placed above the shift engineer by job title only",
    "tag": "D",
    "link": "https://www.careerbuilder.com/job-details/power-systems-engineer-sr-dynamic-studies-taylor-tx--1cf9234a-2967-4143-9252-f32cc5718caf"
   }
  ]
 }
];
export const LADDER_NOTES: string[] = [
 "Note: PEC steps come from different PEC district offices, so the same step can pay differently elsewhere. PEC's journeyworker page also shows $41.67 as a pay range midpoint, so treat that step as approximate.",
 "Other ladders: license requirements are from state pages and are Sourced. Pay comes from postings seen Dec 15 to 17, 2026, one employer per step, so a ladder that crosses employers (the solar field and HVAC ladders) is a Derived picture, not one employer's published ladder. Steps with no pay figure have none in the data. Entry requirements marked Not recorded were not read on the employer pages.",
 "Not covered yet: EV charging technician (one posting, $27 to $40 an hour), data center and energy program roles, and Austin Energy and LCRA apprenticeship steps, which had no pay in the postings found."
];
export const SCALE_MAX = 50; // Assumption: the top of the bar scale in $/hr, chosen so the highest figure (47.65) fits
