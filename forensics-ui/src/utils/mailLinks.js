const buildMailto = (email, subject, body) =>
    `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

export const MAIL_LINKS = {
    info: buildMailto(
        'info@chainforensix.com',
        '[ChainForensix] General Inquiry',
        'Hello ChainForensix Team,\n\nI visited chainforensix.com and wanted to inquire about:\n\n- Topic (e.g., X post evidence preservation, press, or general question):\n- Name / Organization:\n\nThank you.'
    ),
    support: buildMailto(
        'support@chainforensix.com',
        '[ChainForensix] Support Request',
        'Hello ChainForensix Support,\n\nI need assistance with my ChainForensix account or dossier:\n\n- Issue or Question:\n- Account Email or M-Pesa/Paystack Reference (if applicable):\n- Related X Post URL (if applicable):\n\nThank you.'
    ),
    contact: buildMailto(
        'contact@chainforensix.com',
        '[ChainForensix] Consultation / Dossier / Licensing',
        'Hello Brian & ChainForensix Team,\n\nI would like to connect regarding (Certified Case Dossier / Institutional Licensing / Partnership / Acquisition):\n\n- Name & Organization / Role:\n- Brief Details:\n\nThank you.'
    ),
    privacy: buildMailto(
        'support@chainforensix.com',
        '[ChainForensix] Privacy / Data Request',
        'Hello ChainForensix Support,\n\nI am writing regarding a privacy or data protection request under the ChainForensix Privacy Policy:\n\n- Request Type (Access / Correction / Deletion / Question):\n- Account Email:\n- Details:\n\nThank you.'
    ),
    refund: buildMailto(
        'support@chainforensix.com',
        '[ChainForensix] Billing or Refund Review',
        'Hello ChainForensix Support,\n\nI would like to request a billing or refund review:\n\n- M-Pesa or Paystack Reference:\n- Date of Payment:\n- Related X Post URL / Details:\n\nThank you.'
    )
};
