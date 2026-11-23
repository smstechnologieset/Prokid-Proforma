-- ProKidTek proforma upgrade (November 2026)
-- Adds the purchase-order contact settings and removes the total from the
-- default client email body. Safe to run more than once.
--
-- Run this in phpMyAdmin against the production database BEFORE restarting
-- the new build.

INSERT IGNORE INTO `Setting` (`key`, `value`, `updatedAt`) VALUES
  ('po.email', 'prokidtek1@gmail.com', NOW()),
  ('po.phones', '+251-011-554-08-57\n+251-902-89 99 89\n+251-911-20 06 62', NOW());

-- Only replace the old default template. If the body was customised, leave it
-- alone and remove {{total}} manually in Settings -> Email template.
UPDATE `Setting`
SET `value` = 'Dear {{contact}},\n\nPlease find the attached proforma {{ref}} dated {{date}}.\n\nYou can also view it in your client portal: {{portalUrl}}\n\nThis proforma is valid until {{validUntil}}.\n\nThank you for your business.\n\nBest Regards,\n{{signatureName}}\n{{signatureTitle}}\nProKidTek Computer Technology'
WHERE `key` = 'email.bodyTemplate'
  AND `value` LIKE 'Dear {{contact}}%Please find attached proforma {{ref}} dated {{date}} for {{total}}%';
