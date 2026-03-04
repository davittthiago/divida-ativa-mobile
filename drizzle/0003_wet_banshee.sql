ALTER TABLE `devedores` ADD `deletedAt` timestamp;--> statement-breakpoint
ALTER TABLE `devedores` ADD `deletadoPor` int;--> statement-breakpoint
ALTER TABLE `devedores` ADD `deletadoPorNome` varchar(128);