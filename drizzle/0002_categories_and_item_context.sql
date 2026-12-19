CREATE TABLE `categories` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`slug` text NOT NULL,
	`name` text NOT NULL,
	`name_key` text NOT NULL,
	`description` text,
	`position` integer NOT NULL,
	`is_fallback` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_slug_unique` ON `categories` (`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `categories_name_key_unique` ON `categories` (`name_key`);--> statement-breakpoint
INSERT INTO `categories` (`id`, `slug`, `name`, `name_key`, `description`, `position`, `is_fallback`, `created_at`, `updated_at`) VALUES
	(1, 'development', 'Development', 'development', 'Feature delivery, code health, and engineering tooling.', 0, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(2, 'infra-devops', 'Infra / DevOps', 'infra / devops', 'Deployments, environments, scanning, and platform operations.', 1, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(3, 'prod-issue', 'Prod issue', 'prod issue', 'Live incidents, stability, and remediation work.', 2, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(4, 'security', 'Security', 'security', 'Data protection, access, privacy, and compliance.', 3, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(5, 'qa-testing', 'QA / Testing', 'qa / testing', 'UAT, regression, and release validation.', 4, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(6, 'people-process', 'People / Process', 'people / process', 'Ownership, coordination, and team follow-through.', 5, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(7, 'product-planning', 'Product / Planning', 'product / planning', 'Roadmap, requirements, priorities, and scope.', 6, false, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000),
	(8, 'uncategorized', 'Uncategorized', 'uncategorized', NULL, 999, true, CAST(strftime('%s','now') AS INTEGER) * 1000, CAST(strftime('%s','now') AS INTEGER) * 1000);--> statement-breakpoint
ALTER TABLE `action_items` ADD `said_by` text;--> statement-breakpoint
ALTER TABLE `action_items` ADD `involved_people` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `action_items` ADD `is_urgent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `action_items` ADD `urgency_source` text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE `decisions` ADD `said_by` text;--> statement-breakpoint
ALTER TABLE `decisions` ADD `owner` text;--> statement-breakpoint
ALTER TABLE `decisions` ADD `due_date` text;--> statement-breakpoint
ALTER TABLE `decisions` ADD `involved_people` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `decisions` ADD `is_urgent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `decisions` ADD `urgency_source` text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `said_by` text;--> statement-breakpoint
ALTER TABLE `plans` ADD `due_date` text;--> statement-breakpoint
ALTER TABLE `plans` ADD `involved_people` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `is_urgent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `plans` ADD `urgency_source` text DEFAULT 'none' NOT NULL;--> statement-breakpoint
UPDATE `plans` SET `due_date` = `timeframe` WHERE `due_date` IS NULL;--> statement-breakpoint
ALTER TABLE `questions` ADD `said_by` text;--> statement-breakpoint
ALTER TABLE `questions` ADD `owner` text;--> statement-breakpoint
ALTER TABLE `questions` ADD `due_date` text;--> statement-breakpoint
ALTER TABLE `questions` ADD `involved_people` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `questions` ADD `is_urgent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `questions` ADD `urgency_source` text DEFAULT 'none' NOT NULL;--> statement-breakpoint
ALTER TABLE `topics` ADD `category_id` integer REFERENCES categories(id);--> statement-breakpoint
UPDATE `topics` SET `category_id` = 8 WHERE `category_id` IS NULL;--> statement-breakpoint
ALTER TABLE `topics` ADD `category_source` text DEFAULT 'fallback' NOT NULL;--> statement-breakpoint
ALTER TABLE `topics` ADD `category_updated_at` integer;
--> statement-breakpoint
CREATE TRIGGER `topics_category_required_insert` BEFORE INSERT ON `topics`
WHEN NEW.`category_id` IS NULL
BEGIN
	SELECT RAISE(ABORT, 'category_id is required');
END;
--> statement-breakpoint
CREATE TRIGGER `topics_category_required_update` BEFORE UPDATE OF `category_id` ON `topics`
WHEN NEW.`category_id` IS NULL
BEGIN
	SELECT RAISE(ABORT, 'category_id is required');
END;
