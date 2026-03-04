CREATE TABLE `devedores` (
	`id` int AUTO_INCREMENT NOT NULL,
	`nome` varchar(255) NOT NULL,
	`cpfCnpj` varchar(20),
	`telefone` varchar(30),
	`cadastroMunicipal` varchar(50),
	`anoDivida` varchar(50),
	`valorDivida` decimal(15,2) NOT NULL DEFAULT '0.00',
	`parcelamento` varchar(100),
	`refis2025` varchar(100),
	`fase` enum('Pendente','Notificado','Refis/Parcelamento','Pago','Jurídico','Protestado') NOT NULL DEFAULT 'Pendente',
	`dataNotificacao` date,
	`fimNotificacao` date,
	`dataPagamento` date,
	`dataEnvioCartorio` date,
	`dataPagamentoCartorio` date,
	`observacoes` text,
	`importado` boolean NOT NULL DEFAULT false,
	`criadoPor` int,
	`atualizadoPor` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `devedores_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `historico_fases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`devedorId` int NOT NULL,
	`faseAnterior` varchar(50),
	`faseNova` varchar(50) NOT NULL,
	`observacao` text,
	`alteradoPor` int,
	`alteradoPorNome` varchar(128),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `historico_fases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `local_users` (
	`id` int AUTO_INCREMENT NOT NULL,
	`username` varchar(64) NOT NULL,
	`passwordHash` varchar(255) NOT NULL,
	`displayName` varchar(128),
	`role` enum('admin','editor','viewer') NOT NULL DEFAULT 'editor',
	`ativo` boolean NOT NULL DEFAULT true,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`lastLoginAt` timestamp,
	CONSTRAINT `local_users_id` PRIMARY KEY(`id`),
	CONSTRAINT `local_users_username_unique` UNIQUE(`username`)
);
