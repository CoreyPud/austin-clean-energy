import type { Scenario } from './engine';

// Eight everyday situations, two per skill. Answer keys are my own reading of good practice on crews and customer jobs.
// Assumption: have two employers and an instructor review them before using results for anything beyond coaching.
export const SCENARIOS: Scenario[] = [
  { id: 's1', skill: 'safety', prompt: 'You see a coworker skip locking out a panel before starting work. He says it is only a quick job. What do you do?', options: [
    { text: 'Say nothing. He has more experience than you.', pts: 0, why: 'A quick job is when most lockout injuries happen. Staying silent leaves both of you at risk.' },
    { text: 'Mention it to a friend on the crew later.', pts: 1, why: 'Better than nothing, but the hazard is still there right now.' },
    { text: 'Tell him calmly to stop and lock out first, and say you will wait.', pts: 3, why: 'Clear, direct and respectful, and it fixes the hazard immediately.' },
    { text: 'Report him to the foreman right away without speaking to him.', pts: 2, why: 'Gets the hazard handled, but speaking to him first is usually faster and keeps trust.' } ] },
  { id: 's2', skill: 'safety', prompt: 'The foreman tells you to start a job on a roof with wet shingles. You think it is unsafe. What do you do?', options: [
    { text: 'Start anyway. You do not want to look slow.', pts: 0, why: 'Falls are a leading cause of death on roofs. Looking slow costs less than an injury.' },
    { text: 'Say, "I am not comfortable with the wet roof. Can we wait or use fall protection?"', pts: 3, why: 'Names the concern and offers a way forward.' },
    { text: 'Go slowly and hope nobody notices you are nervous.', pts: 1, why: 'The risk remains and nobody can help you.' },
    { text: 'Refuse and walk to the truck.', pts: 1, why: 'Refusing may be right, but starting with a question and a solution works better.' } ] },
  { id: 'c1', skill: 'customer', prompt: 'A customer is angry because your crew arrived two hours after the window. What do you say first?', options: [
    { text: '"That is not my fault, the schedule is set by the office."', pts: 0, why: 'Blaming makes the customer feel dismissed.' },
    { text: '"I am sorry we kept you waiting. Here is what we will do today."', pts: 3, why: 'Acknowledges the problem, then shows the plan.' },
    { text: 'Start working and say nothing about it.', pts: 1, why: 'Avoids the conflict but leaves the customer upset.' },
    { text: '"Traffic was terrible, everyone is late today."', pts: 1, why: 'An explanation without an apology sounds like an excuse.' } ] },
  { id: 'c2', skill: 'customer', prompt: 'A customer asks you to bypass a breaker "just for today" so the equipment runs. What do you do?', options: [
    { text: 'Do it. They are paying, and it is only one day.', pts: 0, why: 'A bypass can start a fire and puts your license and the company at risk.' },
    { text: 'Say no and leave.', pts: 1, why: 'Safe, but leaves the customer with no next step.' },
    { text: '"I cannot do that safely. I can fix the cause or call my lead about a temporary option."', pts: 3, why: 'Holds the line and offers real help.' },
    { text: 'Agree, then tell your boss afterward.', pts: 0, why: 'Too late. Ask before, not after.' } ] },
  { id: 't1', skill: 'team', prompt: 'You do not understand the instructions for a task and the foreman is busy. What do you do?', options: [
    { text: 'Guess and fix it later if it is wrong.', pts: 0, why: 'Rework costs time and materials, and some mistakes cannot be fixed later.' },
    { text: 'Ask a coworker nearby what the foreman likely meant.', pts: 2, why: 'Reasonable, but the coworker may be guessing too.' },
    { text: 'Wait until the foreman is free and stand there.', pts: 1, why: 'Wastes time and may not get an answer.' },
    { text: 'Write down your question, do a safe part of the job, and ask at the next natural break.', pts: 3, why: 'Keeps you productive and gets a clear answer.' } ] },
  { id: 't2', skill: 'team', prompt: 'A coworker keeps leaving you the heavy cleanup at the end of the day. What do you do?', options: [
    { text: 'Do it every time and keep quiet.', pts: 0, why: 'Resentment builds and nothing changes.' },
    { text: 'Complain about him to the rest of the crew.', pts: 0, why: 'Talking behind his back damages trust.' },
    { text: '"Can we take turns on cleanup? I have done it the last three days."', pts: 3, why: 'Specific, calm and proposes a fair rule.' },
    { text: 'Leave the cleanup undone.', pts: 1, why: 'Hurts the crew and the customer.' } ] },
  { id: 'a1', skill: 'account', prompt: 'You cut a wire too short on a job. Your lead has not noticed. What do you do?', options: [
    { text: 'Hide it and hope the inspector does not check.', pts: 0, why: 'A hidden error is a larger problem later.' },
    { text: 'Tell your lead right away, show what you can do to fix it, and ask how they want it handled.', pts: 3, why: 'Early honesty with a fix is what leads value most.' },
    { text: 'Fix it quietly and say nothing.', pts: 1, why: 'Solves it, but you hide a cost and skip a learning moment.' },
    { text: 'Blame the supplier for the wrong length.', pts: 0, why: 'Blaming without evidence damages your word.' } ] },
  { id: 'a2', skill: 'account', prompt: 'You will be 25 minutes late because of a flat tire. When do you tell your lead?', options: [
    { text: 'When you arrive, with an explanation.', pts: 1, why: 'The crew has already waited and planned around you.' },
    { text: 'As soon as you know, by call or text, with a new arrival time.', pts: 3, why: 'Lets the crew adjust. This is what employers look for.' },
    { text: 'Do not say anything. Blame traffic if asked.', pts: 0, why: 'Dishonest and easy to catch.' },
    { text: 'Text a coworker and ask them to cover for you.', pts: 1, why: 'Puts a coworker in a bad spot. Tell your lead directly.' } ] },
];

export const TALK_PROMPTS: string[] = [
  'Tell me about a time you had to learn something new quickly.',
  'Tell me about a time you worked with a team to get something done.',
  'Why do you want this job, and what do you want to be doing in two years?',
];
