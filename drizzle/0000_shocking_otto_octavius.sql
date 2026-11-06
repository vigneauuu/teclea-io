CREATE TABLE `tc_attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`uid` text NOT NULL,
	`lesson` integer NOT NULL,
	`accuracy` real NOT NULL,
	`wpm` real NOT NULL,
	`passed` integer NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `tc_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tc_attempts_owner` ON `tc_attempts` (`uid`,`lesson`);--> statement-breakpoint
CREATE TABLE `tc_duels` (
	`code` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`text` text NOT NULL,
	`created` integer NOT NULL,
	`expires` integer NOT NULL,
	`starts` integer,
	`winner` text,
	FOREIGN KEY (`owner`) REFERENCES `tc_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tc_duels_expiry` ON `tc_duels` (`expires`);--> statement-breakpoint
CREATE TABLE `tc_limits` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `tc_limits_expiry` ON `tc_limits` (`expires`);--> statement-breakpoint
CREATE TABLE `tc_players` (
	`code` text NOT NULL,
	`uid` text NOT NULL,
	`ready` integer DEFAULT 0 NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`errors` integer DEFAULT 0 NOT NULL,
	`seq` integer DEFAULT 0 NOT NULL,
	`finished` integer,
	PRIMARY KEY(`code`, `uid`),
	FOREIGN KEY (`code`) REFERENCES `tc_duels`(`code`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uid`) REFERENCES `tc_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tc_preferences` (
	`uid` text PRIMARY KEY NOT NULL,
	`payload` text NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `tc_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `tc_sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`uid` text NOT NULL,
	`csrf` text NOT NULL,
	`expires` integer NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `tc_users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `tc_sessions_expiry` ON `tc_sessions` (`expires`);--> statement-breakpoint
CREATE TABLE `tc_users` (
	`id` text PRIMARY KEY NOT NULL,
	`username` text NOT NULL,
	`password` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `tc_users_username_unique` ON `tc_users` (`username`);