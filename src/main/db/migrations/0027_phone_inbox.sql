-- «Телефон», adding from the phone (src/main/services/phone/inbox): one row per inbox item Vault has taken, so an
-- item pulled twice (an answer lost on the way to the Worker, a retry) is never applied twice. Service data, not a
-- record: not modelled in the drizzle schema and not in the JSON export; a restored backup brings its own rows back
-- with the records they made.
-- `state`: applying (claimed right before the module's create ran — still so after a crash: refused, never repeated) /
-- applied / rejected; `ref_*` — what was made (a run started on the phone is found by its item id); `acked` — the
-- Worker has the answer.
CREATE TABLE `phone_inbox` (
  `id` text PRIMARY KEY NOT NULL,
  `op` text NOT NULL,
  `state` text NOT NULL,
  `reason` text,
  `ref_type` text,
  `ref_id` text,
  `received_at` integer NOT NULL,
  `done_at` integer,
  `acked` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE INDEX `phone_inbox_unacked` ON `phone_inbox` (`acked`);
