ALTER TABLE `board_columns` ADD `wip_limit` integer;--> statement-breakpoint
ALTER TABLE `boards` ADD `card_templates` text DEFAULT '[]' NOT NULL;