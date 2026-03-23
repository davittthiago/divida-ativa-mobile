import {
  boolean,
  date,
  decimal,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow (Manus OAuth).
 */
export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Tabela de usuários locais (login compartilhado com usuário/senha).
 * Permite criar contas de equipe sem OAuth externo.
 */
export const localUsers = mysqlTable("local_users", {
  id: int("id").autoincrement().primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  passwordHash: varchar("passwordHash", { length: 255 }).notNull(),
  displayName: varchar("displayName", { length: 128 }),
  role: mysqlEnum("role", ["admin", "editor", "viewer"]).default("editor").notNull(),
  ativo: boolean("ativo").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastLoginAt: timestamp("lastLoginAt"),
});

export type LocalUser = typeof localUsers.$inferSelect;
export type InsertLocalUser = typeof localUsers.$inferInsert;

/**
 * Tabela principal de devedores da dívida ativa.
 */
export const devedores = mysqlTable("devedores", {
  id: int("id").autoincrement().primaryKey(),
  nome: varchar("nome", { length: 255 }).notNull(),
  cpfCnpj: varchar("cpfCnpj", { length: 20 }),
  telefone: varchar("telefone", { length: 30 }),
  cadastroMunicipal: varchar("cadastroMunicipal", { length: 50 }),
  anoDivida: varchar("anoDivida", { length: 50 }),
  valorDivida: decimal("valorDivida", { precision: 15, scale: 2 }).default("0.00").notNull(),
  parcelamento: varchar("parcelamento", { length: 100 }),
  refis2025: varchar("refis2025", { length: 100 }),
  // Fase atual
  fase: mysqlEnum("fase", [
    "Pendente",
    "Notificado",
    "Refis/Parcelamento",
    "Pago",
    "Jurídico",
    "Protestado",
  ])
    .default("Pendente")
    .notNull(),
  // Datas — sem restrição de mínimo para permitir datas retroativas
  dataNotificacao: date("dataNotificacao"),
  fimNotificacao: date("fimNotificacao"),
  dataPagamento: date("dataPagamento"),
  dataEnvioCartorio: date("dataEnvioCartorio"),
  dataPagamentoCartorio: date("dataPagamentoCartorio"),
  // Tipo de dívida
  tipoDivida: mysqlEnum("tipoDivida", [
    "IPTU",
    "Taxa de Lixo",
    "Horas Máquinas",
    "ISS",
    "ALVARÁ",
    "Outras",
  ]).default("Outras"),
  // Acréscimos
  juros: decimal("juros", { precision: 15, scale: 2 }).default("0.00"),
  multas: decimal("multas", { precision: 15, scale: 2 }).default("0.00"),
  correcao: decimal("correcao", { precision: 15, scale: 2 }).default("0.00"),
  // Valor efetivamente pago (para arrecadação)
  valorPago: decimal("valorPago", { precision: 15, scale: 2 }).default("0.00"),
  observacoes: text("observacoes"),
  // Controle
  importado: boolean("importado").default(false).notNull(),
  criadoPor: int("criadoPor"),
  atualizadoPor: int("atualizadoPor"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  // Soft delete — exclusão suave para lixeira
  deletedAt: timestamp("deletedAt"),
  deletadoPor: int("deletadoPor"),
  deletadoPorNome: varchar("deletadoPorNome", { length: 128 }),
});

export type Devedor = typeof devedores.$inferSelect;
export type InsertDevedor = typeof devedores.$inferInsert;

/**
 * Histórico de mudanças de fase dos devedores.
 */
export const historicoFases = mysqlTable("historico_fases", {
  id: int("id").autoincrement().primaryKey(),
  devedorId: int("devedorId").notNull(),
  faseAnterior: varchar("faseAnterior", { length: 50 }),
  faseNova: varchar("faseNova", { length: 50 }).notNull(),
  observacao: text("observacao"),
  alteradoPor: int("alteradoPor"),
  alteradoPorNome: varchar("alteradoPorNome", { length: 128 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type HistoricoFase = typeof historicoFases.$inferSelect;
export type InsertHistoricoFase = typeof historicoFases.$inferInsert;

/**
 * Log de auditoria geral — registra todas as ações críticas do sistema.
 */
export const auditoria = mysqlTable("auditoria", {
  id: int("id").autoincrement().primaryKey(),
  // Tipo de ação: login, logout, criar_devedor, editar_devedor, excluir_devedor,
  // restaurar_devedor, mudar_fase, importar_excel, criar_usuario, editar_usuario,
  // excluir_usuario, redefinir_senha, esvaziar_lixeira
  acao: varchar("acao", { length: 64 }).notNull(),
  descricao: text("descricao").notNull(),
  usuarioId: int("usuarioId"),
  usuarioNome: varchar("usuarioNome", { length: 128 }),
  ip: varchar("ip", { length: 64 }),
  devedorId: int("devedorId"),
  devedorNome: varchar("devedorNome", { length: 255 }),
  dadosExtras: text("dadosExtras"), // JSON com dados adicionais
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Auditoria = typeof auditoria.$inferSelect;
export type InsertAuditoria = typeof auditoria.$inferInsert;


/**
 * Tabela de tipos de dívida (IPTU, ISS, Taxa de Lixo, etc).
 */
export const tiposDivida = mysqlTable("tipos_divida", {
  id: int("id").autoincrement().primaryKey(),
  nome: varchar("nome", { length: 128 }).notNull().unique(),
  descricao: text("descricao"),
  ativo: boolean("ativo").default(true).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type TipoDivida = typeof tiposDivida.$inferSelect;
export type InsertTipoDivida = typeof tiposDivida.$inferInsert;
