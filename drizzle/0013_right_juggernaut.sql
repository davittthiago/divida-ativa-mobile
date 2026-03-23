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
--> statement-breakpoint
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
	`tipoDivida` enum('IPTU','Taxa de Lixo','Horas Máquinas','ISS','ALVARÁ','Outras') DEFAULT 'Outras',
	`juros` decimal(15,2) DEFAULT '0.00',
	`multas` decimal(15,2) DEFAULT '0.00',
	`correcao` decimal(15,2) DEFAULT '0.00',
	`valorPago` decimal(15,2) DEFAULT '0.00',
	`observacoes` text,
	`importado` boolean NOT NULL DEFAULT false,
	`criadoPor` int,
	`atualizadoPor` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	`deletedAt` timestamp,
	`deletadoPor` int,
	`deletadoPorNome` varchar(128),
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
--> statement-breakpoint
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
