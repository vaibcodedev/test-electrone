-- When «Гроші на витрати до кінця місяця» were set: contributions recorded after it come off them (null — all of the month).
ALTER TABLE `plan_settings` ADD `in_hand_at` integer;