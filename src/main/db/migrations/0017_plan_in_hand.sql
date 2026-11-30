-- «Гроші на витрати до кінця місяця»: money in hand per currency and the month it counts in. Added, never recreated
-- (CLAUDE.md → migrations).
ALTER TABLE `plan_settings` ADD `in_hand` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `plan_settings` ADD `in_hand_month` text;--> statement-breakpoint
-- «Уже відкладено» now counts for «Закрити борги» too (money for the chosen debts). Until now a payoff plan never showed
-- or used it, so a value there is a leftover of the plan's earlier kind: cleared once, before anyone could set it.
UPDATE `fin_plans` SET `saved` = 0 WHERE `kind` = 'payoff';
