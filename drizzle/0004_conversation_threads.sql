CREATE TABLE `threads` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `threads_updated_at_idx` ON `threads` (`updated_at`);--> statement-breakpoint
INSERT INTO `threads` (`id`, `title`, `description`, `created_at`, `updated_at`)
SELECT `id`, `name`, NULL, `created_at`, `created_at` FROM `topics`;--> statement-breakpoint
ALTER TABLE `topics` ADD `thread_id` integer REFERENCES threads(id);--> statement-breakpoint
UPDATE `topics` SET `thread_id` = `id` WHERE `thread_id` IS NULL;--> statement-breakpoint
CREATE TRIGGER `topics_thread_required_insert` BEFORE INSERT ON `topics`
WHEN NEW.`thread_id` IS NULL
BEGIN
	SELECT RAISE(ABORT, 'thread_id is required');
END;
--> statement-breakpoint
CREATE TRIGGER `topics_thread_required_update` BEFORE UPDATE OF `thread_id` ON `topics`
WHEN NEW.`thread_id` IS NULL
BEGIN
	SELECT RAISE(ABORT, 'thread_id is required');
END;
--> statement-breakpoint
CREATE TABLE `thread_suggestions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`topic_id` integer NOT NULL,
	`suggested_thread_id` integer NOT NULL,
	`confidence` text NOT NULL,
	`reason` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`created_at` integer NOT NULL,
	`resolved_at` integer,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`suggested_thread_id`) REFERENCES `threads`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `thread_suggestions_status_idx` ON `thread_suggestions` (`status`);--> statement-breakpoint
CREATE INDEX `thread_suggestions_topic_idx` ON `thread_suggestions` (`topic_id`);--> statement-breakpoint
CREATE INDEX `thread_suggestions_target_idx` ON `thread_suggestions` (`suggested_thread_id`);
