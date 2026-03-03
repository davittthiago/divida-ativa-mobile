CREATE TABLE `auditoria` (
	`id` int AUTO_INCREMENT NOT NULL,
	`acao` varchar(64) NOT NULL,
	`descricao` text NOT NULL,
	`usuarioId` int,
	`usuarioNome` varchar(128),
	`ip` varchar(64),
	`devedorId` int,
	`devedorNome` varchar(255),
	`dadosExtras` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `auditoria_id` PRIMARY KEY(`id`)
);
