// Content for "Skills check" (claim, then show) and "Reading people". Answer keys are my own reading: Assumption.
export type CheckKey = 'ai' | 'writing' | 'gsuite' | 'excel' | 'etiquette' | 'workorder';

export interface Q { prompt: string; options: string[]; correct: number; why: string }
export interface SheetTask {
  intro: string; labels: Record<string, string>; cells: Record<string, number>; answerCell: string; rows: number; cols: string[]; expected: number;
}
export interface Check {
  key: CheckKey; label: string; blurb: string;
  doc?: string[];            // a document to read first (work order)
  questions: Q[];
  sheet?: SheetTask;
  writing?: { message: string; checks: string[] };
}

export const CLAIM_LEVELS = ['I have not used it', 'I know some', 'I am good at it', 'I am an expert'];
export const CLAIM_EXPECTED = [0, 40, 65, 85]; // Assumption: score a person at each claimed level would typically reach

export const CHECKS: Check[] = [
  { key: 'ai', label: 'Using AI tools', blurb: 'Asking clearly, checking answers, protecting private information.', questions: [
    { prompt: 'Which request will give you the most useful draft?', options: [
      'Write a letter.',
      'Write a 120-word polite email from an HVAC company telling a customer the technician arrives Thursday between 8 and 10 and asking them to clear access to the outdoor unit.',
      'Make it good.',
      'Write something about air conditioners and customers and Thursday.'], correct: 1, why: 'It says who it is from, what to say, how long, and what you want the reader to do.' },
    { prompt: 'An AI summary of a job posting says "pays $32 an hour," but the posting itself shows no pay. What do you do?', options: [
      'Use $32. The AI read the whole posting.',
      'Treat it as unconfirmed and look for the number on the posting or ask the employer.',
      'Add a few dollars to be safe.',
      'Delete the summary and stop using AI.'], correct: 1, why: 'AI tools can state things that are not in the source. Check any figure before you rely on it.' },
    { prompt: 'Which of these should you never paste into a public AI tool?', options: [
      'A general question about how a heat pump works.',
      'A public job description.',
      'A customer\'s name, address, phone and account number.',
      'A blank email template.'], correct: 2, why: 'Private details about customers should not go into tools your employer has not approved.' } ] },
  { key: 'writing', label: 'Writing to customers', blurb: 'A short, clear, polite message.', questions: [],
    writing: { message: 'A customer texts you: "You said you would be here at 9. It is 11. Where are you?" You are stuck at the previous job. Write your reply.', checks: ['Apologizes briefly', 'Says honestly what happened', 'Gives a new, specific arrival time', 'Offers a way to reach you', 'Stays polite and calm'] } },
  { key: 'gsuite', label: 'Google Docs, Sheets and Calendar', blurb: 'Sharing, version history, scheduling and a simple total.', questions: [
    { prompt: 'Three coworkers need to edit a document at the same time and see each other\'s changes. What do you do?', options: [
      'Email the file and wait for each person to send it back.',
      'Put it on a USB drive and pass it around.',
      'Share the Google Doc link with edit access.',
      'Print it and write on the paper.'], correct: 2, why: 'A shared document keeps one live copy.' },
    { prompt: 'You need to see who changed a Google Doc yesterday and what they changed. Where do you look?', options: [
      'Version history.', 'Print preview.', 'The spell checker.', 'Find and replace.'], correct: 0, why: 'Version history lists edits by person and time, and lets you restore an older version.' },
    { prompt: 'You are booking a meeting with four people and want to avoid conflicts. What helps most?', options: [
      'Pick any time and hope.', 'Use Calendar\'s "find a time" view to see when everyone is free.', 'Text each person one at a time.', 'Book it at 7 am.'], correct: 1, why: 'It shows everyone\'s free time on one screen.' } ],
    sheet: { intro: 'The sheet shows hours worked this week. Type a formula in B5 that totals the hours.', labels: { A1: 'Mon', A2: 'Tue', A3: 'Wed', A4: 'Thu', A5: 'Total' }, cells: { B1: 8, B2: 7.5, B3: 6, B4: 8 }, answerCell: 'B5', rows: 5, cols: ['A', 'B'], expected: 29.5 } },
  { key: 'excel', label: 'Excel formulas', blurb: 'Reading formulas and doing a quick calculation.', questions: [
    { prompt: 'What does =SUM(B2:B6) do?', options: ['Adds the numbers in B2 through B6.', 'Counts the cells in B2 through B6.', 'Multiplies B2 by B6.', 'Finds the largest number in B2 through B6.'], correct: 0, why: 'SUM adds the values in the range.' },
    { prompt: 'You copy the formula =B2*C2 from row 2 down to row 3. What does it become?', options: ['=B2*C2', '=B3*C3', '=B3*C2', '=B2*C3'], correct: 1, why: 'References move with the row unless you lock them with a dollar sign.' },
    { prompt: 'You want the top row to stay visible while you scroll a long list. What do you use?', options: ['Freeze panes.', 'Merge cells.', 'Sort A to Z.', 'Print area.'], correct: 0, why: 'Freezing panes keeps header rows in view.' } ],
    sheet: { intro: 'The price is in B1. Type a formula in B2 that gives the price with 8% sales tax added.', labels: { A1: 'Price', A2: 'With 8% tax' }, cells: { B1: 100 }, answerCell: 'B2', rows: 2, cols: ['A', 'B'], expected: 108 } },
  { key: 'etiquette', label: 'Phone and email etiquette', blurb: 'What to say when you do not know the answer.', questions: [
    { prompt: 'A customer calls with a question you cannot answer. What do you say?', options: ['"I do not know."', '"Not my department."', '"Let me find out and call you back by 3 pm today."', '"Check our website."'], correct: 2, why: 'It admits the gap and promises a specific next step.' },
    { prompt: 'Which subject line works best for an email about moving a visit?', options: ['Hi', 'URGENT!!!', 'Question', 'Reschedule: Thursday 9 am visit at 214 Oak St'], correct: 3, why: 'It says what the email is about and which visit, before it is opened.' },
    { prompt: 'You leave a voicemail. What should it include?', options: ['Only "call me back."', 'Your name, company, reason for calling, and your number, said slowly.', 'A long explanation of the job.', 'Nothing. Send a text.'], correct: 1, why: 'The listener should be able to act without replaying it.' } ] },
  { key: 'workorder', label: 'Reading a work order', blurb: 'Pulling out the time, the warning and the first step.', doc: [
    'WORK ORDER 4471 (example)', 'Customer: R. Alvarez, 214 Oak St, Round Rock', 'Window: Thursday 8:00 to 10:00 am', 'Job: Replace run capacitor on outdoor AC unit', 'Parts: 1 x 35/5 capacitor (on truck 12)', 'Notes: Dog in back yard. Call before entering the yard. Customer phone 512-555-0147', 'Safety: Shut off power at the outdoor disconnect and lock out before opening the unit. Discharge the capacitor before touching it.'],
    questions: [
    { prompt: 'When may you arrive?', options: ['Any time Thursday.', 'Between 8:00 and 10:00 am on Thursday.', 'Before 8:00 am.', 'After 10:00 am.'], correct: 1, why: 'The window is the promise made to the customer.' },
    { prompt: 'What do you do before you go into the yard?', options: ['Go in quietly.', 'Text your boss.', 'Check the parts list.', 'Call the customer.'], correct: 3, why: 'The note asks for a call first because of the dog.' },
    { prompt: 'What must happen before you touch the capacitor?', options: ['Put on gloves only.', 'Take a photo of the unit.', 'Power off at the disconnect, lock out, and discharge the capacitor.', 'Order another capacitor.'], correct: 2, why: 'The safety line comes before the repair steps.' } ] },
];

// ---------- Reading people ----------
export type Pose = 'crossed' | 'lean' | 'hips' | 'slump' | 'pockets' | 'open';
export interface Scene {
  id: string; title: string; pose: Pose; gaze: 'left' | 'right' | 'down' | 'front'; context: string; alt: string;
  readings: { text: string; plausible: boolean }[];
  next: { text: string; pts: 0 | 1 | 2 | 3; why: string }[];
}
export const SCENES: Scene[] = [
  { id: 'r1', title: 'After the safety talk', pose: 'crossed', gaze: 'down', alt: 'A figure stands back from the group with arms crossed and head lowered.',
    context: 'The foreman finishes a safety talk and asks, "Any questions?" One worker stands a step back with his arms crossed and his head down. Nobody speaks.',
    readings: [{ text: 'He might be unsure and not want to ask in front of others.', plausible: true }, { text: 'He might be cold or tired.', plausible: true }, { text: 'He might disagree but has not said so.', plausible: true }, { text: 'He is definitely being rude.', plausible: false }, { text: 'He understood everything.', plausible: false }],
    next: [{ text: 'Ask the group again, louder.', pts: 0, why: 'Louder does not make it easier to speak up.' }, { text: 'Say, "Do you have a problem?"', pts: 0, why: 'Puts him on the spot and assumes the worst.' }, { text: 'After the talk, quietly ask, "Is anything unclear on the lockout step?"', pts: 3, why: 'Private, specific and checks the guess without accusing.' }, { text: 'Ignore it.', pts: 1, why: 'A real misunderstanding on safety may go unnoticed.' }] },
  { id: 'r2', title: 'During a walk-through', pose: 'lean', gaze: 'front', alt: 'A figure leans slightly toward the speaker with hands clasped in front.',
    context: 'You explain a wiring plan. A new apprentice leans toward you, nods, and keeps looking at the panel you are pointing to.',
    readings: [{ text: 'He is probably following and interested.', plausible: true }, { text: 'He may want to start the work.', plausible: true }, { text: 'He agrees with every detail.', plausible: false }, { text: 'He has no questions.', plausible: false }, { text: 'He might be nodding to be polite.', plausible: true }],
    next: [{ text: 'Carry on and skip questions. He looks fine.', pts: 1, why: 'Nodding is not proof of understanding.' }, { text: 'Stop and ask, "Walk me through what you would do first."', pts: 3, why: 'Checks understanding by having him show it.' }, { text: 'Say, "You get it, right?"', pts: 0, why: 'A yes/no question invites a polite yes.' }, { text: 'Move on to a different topic.', pts: 0, why: 'You learn nothing about whether he followed.' }] },
  { id: 'r3', title: 'At the front door', pose: 'hips', gaze: 'left', alt: 'A figure stands with hands on hips and one foot raised, tapping.',
    context: 'You arrive 20 minutes after the start of your window. The customer stands in the doorway with hands on hips and one foot tapping. He glances at his watch.',
    readings: [{ text: 'He is probably frustrated about the wait.', plausible: true }, { text: 'He may have somewhere to be.', plausible: true }, { text: 'He will refuse to pay.', plausible: false }, { text: 'He is probably worried the job will take longer.', plausible: true }, { text: 'He is angry at you personally.', plausible: false }],
    next: [{ text: 'Start unloading without a word.', pts: 0, why: 'Ignores the problem.' }, { text: 'Say, "Sorry to keep you waiting. Here is what I will do today and about how long it will take."', pts: 3, why: 'Acknowledges, then gives a plan.' }, { text: 'Say, "Traffic was awful."', pts: 1, why: 'An excuse without an apology.' }, { text: 'Say, "I am on time. The window was 8 to 10."', pts: 0, why: 'Arguing about the window will not settle him.' }] },
  { id: 'r4', title: 'The interview', pose: 'slump', gaze: 'down', alt: 'A figure with rounded shoulders and head tilted down, arms hanging.',
    context: 'You are interviewing a candidate. He answers in a quiet voice, shoulders rounded, eyes on the table.',
    readings: [{ text: 'He is probably nervous.', plausible: true }, { text: 'He might be tired.', plausible: true }, { text: 'He is not interested in the job.', plausible: false }, { text: 'He might be shy, or not used to interviews.', plausible: true }, { text: 'He has nothing to say.', plausible: false }],
    next: [{ text: 'Say, "You seem uninterested."', pts: 0, why: 'A guess stated as fact will make it worse.' }, { text: 'Slow down, smile, and ask an easy, open question like "What do you enjoy working on?"', pts: 3, why: 'Lowers the pressure so you can see more of him.' }, { text: 'End the interview early.', pts: 0, why: 'Quiet does not mean unqualified.' }, { text: 'Ask harder questions to see how he copes.', pts: 1, why: 'May just increase the nerves.' }] },
  { id: 'r5', title: 'After a mistake', pose: 'pockets', gaze: 'right', alt: 'A figure with hands in pockets turns his head away from the speaker.',
    context: 'A coworker wired a circuit backwards. You ask him about it. He puts his hands in his pockets and turns his head away.',
    readings: [{ text: 'He might be embarrassed.', plausible: true }, { text: 'He might feel defensive.', plausible: true }, { text: 'He does not care about the mistake.', plausible: false }, { text: 'He might need a moment before he can talk about it.', plausible: true }, { text: 'He will deny it.', plausible: false }],
    next: [{ text: 'Raise your voice so he faces you.', pts: 0, why: 'Raises the defensiveness.' }, { text: 'Say calmly, "Let us look at it together and fix it. I want to understand what happened."', pts: 3, why: 'Keeps it about the fix, not about blame.' }, { text: 'Fix it yourself and say nothing.', pts: 1, why: 'Solves today but not the cause.' }, { text: 'Tell the whole crew.', pts: 0, why: 'Public blame breaks trust.' }] },
  { id: 'r6', title: 'Meeting a new customer', pose: 'open', gaze: 'front', alt: 'A figure stands relaxed with palms open and arms slightly away from the body.',
    context: 'A customer greets you with a relaxed stance, palms open and an easy posture, and invites you inside.',
    readings: [{ text: 'He seems comfortable and welcoming.', plausible: true }, { text: 'He is probably open to talking.', plausible: true }, { text: 'He will agree to anything you suggest.', plausible: false }, { text: 'He has no concerns.', plausible: false }, { text: 'He is relaxed now, but may still have questions.', plausible: true }],
    next: [{ text: 'Assume he approves the price and begin work.', pts: 0, why: 'Friendly is not the same as agreed.' }, { text: 'Thank him, then confirm the job and the price before you start.', pts: 3, why: 'Builds on the good start and confirms the details.' }, { text: 'Skip the greeting and get started.', pts: 1, why: 'Wastes a good start.' }, { text: 'Ask him to sign now.', pts: 1, why: 'Premature. Confirm the scope first.' }] },
];

// Rotate the next-step options by scene so the best answer is not always in the same place.
SCENES.forEach((s, i) => { const k = i % s.next.length; s.next = [...s.next.slice(k), ...s.next.slice(0, k)]; });
