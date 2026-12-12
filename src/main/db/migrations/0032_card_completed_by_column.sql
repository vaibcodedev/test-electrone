-- Whether a card was closed only because its column was made «Готово»: unmaking the column reopens just those cards,
-- a card closed by the person keeps its date (weekly review, activity). Added, never recreated (CLAUDE.md → migrations).
-- Existing cards get 0: none of them is reopened by a later unmaking, every completion date stays as it is.
ALTER TABLE `cards` ADD `completed_by_column` integer DEFAULT false NOT NULL;
