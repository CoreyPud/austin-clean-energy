import campaigns from './policy-campaign-v2.6.json';

export interface CampaignWindow {
  initiativeId: number;
  startDate: string;
  endDate: string;
  sprintWindow: string;
}

// Start dates come from the supplied v2.6 campaign plan, not from the initiative narratives.
const WINDOWS = new Map<number, CampaignWindow>(
  campaigns.map((campaign) => [
    campaign.initiativeId,
    {
      initiativeId: campaign.initiativeId,
      startDate: campaign.startDate,
      endDate: campaign.endDate,
      sprintWindow: campaign.sprintWindow,
    },
  ]),
);

export function initiativeStartDate(initiativeId: number): string | undefined {
  return WINDOWS.get(initiativeId)?.startDate;
}

export function initiativeSprintWindow(initiativeId: number): string | undefined {
  return WINDOWS.get(initiativeId)?.sprintWindow;
}

export function formatInitiativeDate(isoDate: string | undefined): string {
  if (!isoDate) return 'Not supplied';
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed)) return 'Not supplied';
  return new Date(parsed).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// Earliest first; initiatives with no supplied date sink to the bottom instead of faking a date.
export function compareByStartDate(aId: number, bId: number): number {
  const a = initiativeStartDate(aId);
  const b = initiativeStartDate(bId);
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}
