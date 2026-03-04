CREATE TABLE `tipos_divida` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nome` varchar(128) NOT NULL,
	`descricao` text,
	`ativo` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `tipos_divida_id` PRIMARY KEY(`id`),
	CONSTRAINT `tipos_divida_nome_unique` UNIQUE(`nome`)
);
