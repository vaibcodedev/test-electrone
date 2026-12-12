-- Whose money a regular payment's «оплачено» mark is, kept on the mark itself: switching «Враховувати в моїх
-- витратах» later no longer rewrites past months, and deleting the payment removes only the client's marks.
-- Added, never recreated (CLAUDE.md → migrations).
ALTER TABLE `expenses` ADD `client_paid` integer DEFAULT false NOT NULL;
--> statement-breakpoint
-- Until now a mark was the client's whenever its payment is «Платить клієнт» right now: the existing marks get exactly
-- that, so every month sums the same before and after. Part of this migration — it runs once per database.
UPDATE `expenses` SET `client_paid` = 1
WHERE `subscription_id` IN (SELECT `id` FROM `subscriptions` WHERE `own_expense` = 0);
