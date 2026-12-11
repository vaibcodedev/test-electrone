-- When a checklist item was last unticked: a tick from the phone made before it no longer ticks the item again. Only
-- added, never recreated: old rows have none (an untick before this update leaves no time, as before).
ALTER TABLE `checklist_items` ADD `undone_at` integer;