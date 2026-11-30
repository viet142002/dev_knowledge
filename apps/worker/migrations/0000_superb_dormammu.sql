CREATE TABLE `categories` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`parent_id` text,
	`description` text DEFAULT '' NOT NULL,
	`icon` text,
	`sort_order` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`parent_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict
);
--> statement-breakpoint
CREATE UNIQUE INDEX `categories_slug_unique` ON `categories` (`slug`);--> statement-breakpoint
CREATE TABLE `knowledge_drafts` (
	`knowledge_id` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`knowledge_id`) REFERENCES `knowledge_items`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `knowledge_items` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`slug` text NOT NULL,
	`summary` text DEFAULT '' NOT NULL,
	`type` text NOT NULL,
	`content_markdown` text DEFAULT '' NOT NULL,
	`language` text,
	`category_id` text,
	`source_url` text,
	`status` text DEFAULT 'draft' NOT NULL,
	`is_favorite` integer DEFAULT false NOT NULL,
	`seo_title` text,
	`seo_description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	`published_at` integer,
	FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON UPDATE no action ON DELETE restrict,
	CONSTRAINT "knowledge_items_type_check" CHECK("knowledge_items"."type" in ('hook', 'snippet', 'tip', 'trick', 'note', 'reference')),
	CONSTRAINT "knowledge_items_status_check" CHECK("knowledge_items"."status" in ('draft', 'published'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `knowledge_items_slug_unique` ON `knowledge_items` (`slug`);--> statement-breakpoint
CREATE INDEX `knowledge_items_status_published_idx` ON `knowledge_items` (`status`,`published_at`);--> statement-breakpoint
CREATE INDEX `knowledge_items_status_updated_idx` ON `knowledge_items` (`status`,`updated_at`);--> statement-breakpoint
CREATE INDEX `knowledge_items_category_idx` ON `knowledge_items` (`category_id`);--> statement-breakpoint
CREATE TABLE `knowledge_tags` (
	`knowledge_id` text NOT NULL,
	`tag_id` text NOT NULL,
	PRIMARY KEY(`knowledge_id`, `tag_id`),
	FOREIGN KEY (`knowledge_id`) REFERENCES `knowledge_items`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`tag_id`) REFERENCES `tags`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `knowledge_tags_tag_idx` ON `knowledge_tags` (`tag_id`);--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tags` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tags_slug_unique` ON `tags` (`slug`);