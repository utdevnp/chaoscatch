CREATE TABLE `contradictions` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`topic_id` integer,
	`thread_id` integer,
	`topic_name` text NOT NULL,
	`person` text NOT NULL,
	`item_a_type` text NOT NULL,
	`item_a_id` integer,
	`item_b_type` text NOT NULL,
	`item_b_id` integer,
	`statement_a` text NOT NULL,
	`statement_b` text NOT NULL,
	`quote_a` text,
	`quote_b` text,
	`meeting_a_id` integer,
	`meeting_b_id` integer,
	`explanation` text NOT NULL,
	`confidence` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`thread_id`) REFERENCES `threads`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `contradictions_status_idx` ON `contradictions` (`status`);--> statement-breakpoint
CREATE INDEX `contradictions_topic_idx` ON `contradictions` (`topic_id`);