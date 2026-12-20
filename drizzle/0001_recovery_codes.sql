CREATE TABLE IF NOT EXISTS `tc_recovery_codes` (
	`uid` text PRIMARY KEY NOT NULL,
	`code_hash` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`uid`) REFERENCES `tc_users`(`id`) ON UPDATE no action ON DELETE cascade
);
