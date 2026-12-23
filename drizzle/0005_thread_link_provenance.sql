ALTER TABLE `topics` ADD `thread_link_source` text DEFAULT 'initial' NOT NULL;--> statement-breakpoint
ALTER TABLE `topics` ADD `thread_link_confidence` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `thread_link_reason` text;--> statement-breakpoint
ALTER TABLE `topics` ADD `thread_linked_at` integer;