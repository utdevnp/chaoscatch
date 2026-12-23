CREATE TABLE `knowledge_entries` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`statement` text NOT NULL,
	`detail` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`source` text DEFAULT 'ai' NOT NULL,
	`confidence` integer DEFAULT 0 NOT NULL,
	`confidence_tier` text DEFAULT 'low' NOT NULL,
	`confidence_breakdown` text NOT NULL,
	`people` text DEFAULT '[]' NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`reviewed_at` integer
);
--> statement-breakpoint
CREATE INDEX `knowledge_entries_status_idx` ON `knowledge_entries` (`status`);--> statement-breakpoint
CREATE INDEX `knowledge_entries_kind_idx` ON `knowledge_entries` (`kind`);--> statement-breakpoint
CREATE TABLE `knowledge_entry_topics` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` integer NOT NULL,
	`topic_id` integer NOT NULL,
	FOREIGN KEY (`entry_id`) REFERENCES `knowledge_entries`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_entry_topics_entry_topic_idx` ON `knowledge_entry_topics` (`entry_id`,`topic_id`);--> statement-breakpoint
CREATE TABLE `knowledge_sources` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`entry_id` integer NOT NULL,
	`meeting_id` integer,
	`topic_id` integer,
	`item_type` text,
	`item_id` integer,
	`quote` text NOT NULL,
	`source` text NOT NULL,
	`speaker` text,
	`timestamp` text,
	`said_by` text,
	`owner` text,
	`position` integer NOT NULL,
	FOREIGN KEY (`entry_id`) REFERENCES `knowledge_entries`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`meeting_id`) REFERENCES `meetings`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`topic_id`) REFERENCES `topics`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `knowledge_sources_entry_idx` ON `knowledge_sources` (`entry_id`);--> statement-breakpoint
CREATE INDEX `knowledge_sources_meeting_idx` ON `knowledge_sources` (`meeting_id`);