-- Whether the app (not the person) last restated «Уже відкладено»: «Скасувати» never brings back what it fixed.
ALTER TABLE `fin_plans` ADD `saved_auto` integer DEFAULT false NOT NULL;