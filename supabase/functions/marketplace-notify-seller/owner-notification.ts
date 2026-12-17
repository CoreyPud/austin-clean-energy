export interface OwnerInstallInquiry {
  id: string;
  listingTitle: string;
  buyerName: string;
  buyerEmail: string;
  buyerPhone: string;
  message: string;
  wantsInstallHelp: boolean;
  installNotes: string;
}

export function ownerInstallNotification(inquiry: OwnerInstallInquiry) {
  if (!inquiry.wantsInstallHelp) return null;

  return {
    subject: 'New solar equipment installation-help request',
    text: [
      'A buyer requested installation help through the used solar equipment marketplace.',
      '',
      `Listing: ${inquiry.listingTitle || 'Not provided'}`,
      `Buyer: ${inquiry.buyerName}`,
      `Reply email: ${inquiry.buyerEmail}`,
      `Phone: ${inquiry.buyerPhone || 'Not provided'}`,
      '',
      'Message:',
      inquiry.message,
      '',
      'Installation notes:',
      inquiry.installNotes || 'None provided',
      '',
      'Installation is a separate service, from a separate provider, at a separate cost. Please connect the buyer with an installer if you can help.',
    ].join('\n'),
    replyTo: inquiry.buyerEmail,
    idempotencyKey: `marketplace-install-help-${inquiry.id}`,
  };
}
