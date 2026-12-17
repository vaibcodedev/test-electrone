-- «Проблеми» get their own name in the data too: the type `fix` → `problem`, the table `fixes` → `problems`, record links
-- `vault:fix/<id>` → `vault:problem/<id>`. No table is recreated and no row is dropped or added: one RENAME and UPDATEs
-- of values. DbContext keeps a copy of the database before this runs (`backups/pre-update-…db`).
--
-- 1. The table. Nothing points at it (no FK, trigger, index or view names it); RENAME keeps every row, rowid and column.
ALTER TABLE `fixes` RENAME TO `problems`;--> statement-breakpoint
-- 2. The type in every polymorphic (entity_type, entity_id) place: tags, links both ways, pins and favorites, files,
--    timer records, what the phone made, the search index (FTS5: an UNINDEXED column, updated in place). No row of type
--    `problem` exists before this, so no key of these tables can collide.
UPDATE `entity_tags` SET `entity_type` = 'problem' WHERE `entity_type` = 'fix';--> statement-breakpoint
UPDATE `entity_links` SET `from_type` = 'problem' WHERE `from_type` = 'fix';--> statement-breakpoint
UPDATE `entity_links` SET `to_type` = 'problem' WHERE `to_type` = 'fix';--> statement-breakpoint
UPDATE `pins` SET `entity_type` = 'problem' WHERE `entity_type` = 'fix';--> statement-breakpoint
UPDATE `attachments` SET `entity_type` = 'problem' WHERE `entity_type` = 'fix';--> statement-breakpoint
UPDATE `time_records` SET `entity_type` = 'problem' WHERE `entity_type` = 'fix';--> statement-breakpoint
UPDATE `events` SET `source_type` = 'problem' WHERE `source_type` = 'fix';--> statement-breakpoint
UPDATE `phone_inbox` SET `ref_type` = 'problem' WHERE `ref_type` = 'fix';--> statement-breakpoint
UPDATE `search_index` SET `entity_type` = 'problem' WHERE `entity_type` = 'fix';--> statement-breakpoint
-- 3. A finished week keeps its rows as JSON (records with their type and page): the same names there.
UPDATE `weekly_reviews`
SET `snapshot` = replace(replace(`snapshot`, '"type":"fix"', '"type":"problem"'), '"route":"/fixes', '"route":"/problems')
WHERE `snapshot` LIKE '%"type":"fix"%' OR `snapshot` LIKE '%"route":"/fixes%';--> statement-breakpoint
-- 4. Record links typed with «[[» in any text a person writes (Markdown and plain fields alike; JSON columns that hold
--    such text — card templates, template versions — too). `updated_at` stays: the text did not change for its reader.
--    shared/wikilinks.ts still reads `vault:fix/` as a problem (text pasted from an old export or backup).
UPDATE `application_stages` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `application_stages` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `applications` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `applications` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `applications` SET `cover_letter` = replace(`cover_letter`, 'vault:fix/', 'vault:problem/') WHERE `cover_letter` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `applications` SET `contact` = replace(`contact`, 'vault:fix/', 'vault:problem/') WHERE `contact` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `applications` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `board_checkins` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `board_columns` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `boards` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `boards` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `boards` SET `card_templates` = replace(`card_templates`, 'vault:fix/', 'vault:problem/') WHERE `card_templates` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `bookmarks` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `bookmarks` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `bookmarks` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `card_checklist` SET `text` = replace(`text`, 'vault:fix/', 'vault:problem/') WHERE `text` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `cards` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `cards` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `checklist_items` SET `text` = replace(`text`, 'vault:fix/', 'vault:problem/') WHERE `text` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `checklist_items` SET `hint` = replace(`hint`, 'vault:fix/', 'vault:problem/') WHERE `hint` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `checklists` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `checklists` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `claude_items` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `claude_items` SET `summary` = replace(`summary`, 'vault:fix/', 'vault:problem/') WHERE `summary` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `claude_items` SET `content` = replace(`content`, 'vault:fix/', 'vault:problem/') WHERE `content` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `clients` SET `name` = replace(`name`, 'vault:fix/', 'vault:problem/') WHERE `name` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `clients` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `clients` SET `how_to_communicate` = replace(`how_to_communicate`, 'vault:fix/', 'vault:problem/') WHERE `how_to_communicate` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `companies` SET `name` = replace(`name`, 'vault:fix/', 'vault:problem/') WHERE `name` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `companies` SET `stack` = replace(`stack`, 'vault:fix/', 'vault:problem/') WHERE `stack` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `companies` SET `contacts` = replace(`contacts`, 'vault:fix/', 'vault:problem/') WHERE `contacts` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `companies` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `credentials` SET `label` = replace(`label`, 'vault:fix/', 'vault:problem/') WHERE `label` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `credentials` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `credit_txs` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `debt_entries` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `debts` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `debts` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `designs` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `designs` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `dev_projects` SET `name` = replace(`name`, 'vault:fix/', 'vault:problem/') WHERE `name` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `dev_projects` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `events` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `events` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `expenses` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `expenses` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `fin_plans` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `fin_plans` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `goals` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `ideas` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `ideas` SET `body` = replace(`body`, 'vault:fix/', 'vault:problem/') WHERE `body` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `incomes` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `incomes` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `interview_questions` SET `topic` = replace(`topic`, 'vault:fix/', 'vault:problem/') WHERE `topic` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `interview_questions` SET `question` = replace(`question`, 'vault:fix/', 'vault:problem/') WHERE `question` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `interview_questions` SET `answer` = replace(`answer`, 'vault:fix/', 'vault:problem/') WHERE `answer` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `job_boards` SET `name` = replace(`name`, 'vault:fix/', 'vault:problem/') WHERE `name` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `job_boards` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `libraries` SET `name` = replace(`name`, 'vault:fix/', 'vault:problem/') WHERE `name` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `libraries` SET `purpose` = replace(`purpose`, 'vault:fix/', 'vault:problem/') WHERE `purpose` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `libraries` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `message_templates` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `message_templates` SET `body` = replace(`body`, 'vault:fix/', 'vault:problem/') WHERE `body` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `message_templates` SET `versions` = replace(`versions`, 'vault:fix/', 'vault:problem/') WHERE `versions` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `message_templates` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `moodboards` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `moodboards` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `notes` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `notes` SET `body` = replace(`body`, 'vault:fix/', 'vault:problem/') WHERE `body` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `payments` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `plan_contributions` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `platforms` SET `name` = replace(`name`, 'vault:fix/', 'vault:problem/') WHERE `name` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `platforms` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `platforms` SET `pre_checklist` = replace(`pre_checklist`, 'vault:fix/', 'vault:problem/') WHERE `pre_checklist` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `portfolio_cases` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `portfolio_cases` SET `problem` = replace(`problem`, 'vault:fix/', 'vault:problem/') WHERE `problem` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `portfolio_cases` SET `what_done` = replace(`what_done`, 'vault:fix/', 'vault:problem/') WHERE `what_done` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `portfolio_cases` SET `result` = replace(`result`, 'vault:fix/', 'vault:problem/') WHERE `result` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `portfolio_cases` SET `text_en` = replace(`text_en`, 'vault:fix/', 'vault:problem/') WHERE `text_en` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `problems` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `problems` SET `error_text` = replace(`error_text`, 'vault:fix/', 'vault:problem/') WHERE `error_text` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `problems` SET `cause` = replace(`cause`, 'vault:fix/', 'vault:problem/') WHERE `cause` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `problems` SET `solution` = replace(`solution`, 'vault:fix/', 'vault:problem/') WHERE `solution` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `problems` SET `context` = replace(`context`, 'vault:fix/', 'vault:problem/') WHERE `context` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `projects` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `projects` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `proposals` SET `job_title` = replace(`job_title`, 'vault:fix/', 'vault:problem/') WHERE `job_title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `proposals` SET `job_description` = replace(`job_description`, 'vault:fix/', 'vault:problem/') WHERE `job_description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `proposals` SET `cover_letter` = replace(`cover_letter`, 'vault:fix/', 'vault:problem/') WHERE `cover_letter` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `proposals` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `red_flags` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `red_flags` SET `signs` = replace(`signs`, 'vault:fix/', 'vault:problem/') WHERE `signs` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `red_flags` SET `action` = replace(`action`, 'vault:fix/', 'vault:problem/') WHERE `action` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `regular_incomes` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `regular_incomes` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `resumes` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `resumes` SET `changes` = replace(`changes`, 'vault:fix/', 'vault:problem/') WHERE `changes` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `snippets` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `snippets` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `snippets` SET `code` = replace(`code`, 'vault:fix/', 'vault:problem/') WHERE `code` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `subscriptions` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `subscriptions` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `time_entries` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `time_records` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `ui_components` SET `title` = replace(`title`, 'vault:fix/', 'vault:problem/') WHERE `title` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `ui_components` SET `description` = replace(`description`, 'vault:fix/', 'vault:problem/') WHERE `description` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `ui_components` SET `code` = replace(`code`, 'vault:fix/', 'vault:problem/') WHERE `code` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `weekly_reviews` SET `summary` = replace(`summary`, 'vault:fix/', 'vault:problem/') WHERE `summary` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `weekly_reviews` SET `plan` = replace(`plan`, 'vault:fix/', 'vault:problem/') WHERE `plan` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `withdrawals` SET `note` = replace(`note`, 'vault:fix/', 'vault:problem/') WHERE `note` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `words` SET `term` = replace(`term`, 'vault:fix/', 'vault:problem/') WHERE `term` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `words` SET `translation` = replace(`translation`, 'vault:fix/', 'vault:problem/') WHERE `translation` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `words` SET `example` = replace(`example`, 'vault:fix/', 'vault:problem/') WHERE `example` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `words` SET `example_translation` = replace(`example_translation`, 'vault:fix/', 'vault:problem/') WHERE `example_translation` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `words` SET `context` = replace(`context`, 'vault:fix/', 'vault:problem/') WHERE `context` LIKE '%vault:fix/%';--> statement-breakpoint
UPDATE `words` SET `notes` = replace(`notes`, 'vault:fix/', 'vault:problem/') WHERE `notes` LIKE '%vault:fix/%';
