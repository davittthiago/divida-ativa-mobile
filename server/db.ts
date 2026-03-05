import crypto from "crypto";
import { and, desc, eq, isNull, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import {
  Devedor,
  InsertDevedor,
  InsertHistoricoFase,
  InsertLocalUser,
  InsertUser,
  TipoDivida,
  InsertTipoDivida,
  auditoria,
  devedores,
  historicoFases,
  localUsers,
  tiposDivida,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;
let _pool: mysql.Pool | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      if (!_pool) {
        _pool = mysql.createPool(process.env.DATABASE_URL);
      }
      _db = drizzle(_pool, { logger: true });
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
      _pool = null;
    }
  }
  return _db;
}

// ─── Manus OAuth users ────────────────────────────────────────────────────────

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) { console.warn("[Database] Cannot upsert user: database not available"); return; }

  try {
    const values: InsertUser = { openId: user.openId };
    const updateSet: Record<string, unknown> = {};
    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];
    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };
    textFields.forEach(assignNullable);
    if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
    if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
    else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
    if (!values.lastSignedIn) values.lastSignedIn = new Date();
    if (Object.keys(updateSet).length === 0) updateSet.lastSignedIn = new Date();
    await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result.length > 0 ? result[0] : undefined;
}

// ─── Usuários locais (login compartilhado) ────────────────────────────────────

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + "divida_ativa_salt_2025").digest("hex");
}

export async function createLocalUser(data: { username: string; password: string; displayName?: string; role?: "admin" | "editor" | "viewer" }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const passwordHash = hashPassword(data.password);
  await db.insert(localUsers).values({
    username: data.username.toLowerCase().trim(),
    passwordHash,
    displayName: data.displayName ?? data.username,
    role: data.role ?? "editor",
    ativo: true,
  });
}

export async function authenticateLocalUser(username: string, password: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const passwordHash = hashPassword(password);
  const result = await db
    .select()
    .from(localUsers)
    .where(and(eq(localUsers.username, username.toLowerCase().trim()), eq(localUsers.passwordHash, passwordHash), eq(localUsers.ativo, true)))
    .limit(1);
  if (result.length === 0) return null;
  const user = result[0];
  // Atualizar último login
  await db.update(localUsers).set({ lastLoginAt: new Date() }).where(eq(localUsers.id, user.id));
  return user;
}

export async function getLocalUserById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(localUsers).where(eq(localUsers.id, id)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function listLocalUsers() {
  const db = await getDb();
  if (!db) return [];
  return db.select({
    id: localUsers.id,
    username: localUsers.username,
    displayName: localUsers.displayName,
    role: localUsers.role,
    ativo: localUsers.ativo,
    createdAt: localUsers.createdAt,
    lastLoginAt: localUsers.lastLoginAt,
  }).from(localUsers).orderBy(localUsers.username);
}

export async function updateLocalUser(id: number, data: { username?: string; displayName?: string; role?: "admin" | "editor" | "viewer"; ativo?: boolean; password?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: Partial<InsertLocalUser> = {};
  if (data.username !== undefined) updateData.username = data.username.toLowerCase().trim();
  if (data.displayName !== undefined) updateData.displayName = data.displayName;
  if (data.role !== undefined) updateData.role = data.role;
  if (data.ativo !== undefined) updateData.ativo = data.ativo;
  if (data.password !== undefined) updateData.passwordHash = hashPassword(data.password);
  if (Object.keys(updateData).length > 0) {
    await db.update(localUsers).set(updateData).where(eq(localUsers.id, id));
  }
}

export async function arrecadacaoPorUsuario() {
  const db = await getDb();
  if (!db) return [];
  // Busca devedores pagos agrupados por criadoPor, cruzando com tabela de usuários
  const result = await db.execute(sql`
    SELECT
      COALESCE(u.displayName, u.username, 'Desconhecido') AS nomeUsuario,
      COUNT(*) AS totalPagamentos,
      COALESCE(SUM(d.valorDivida), 0) AS totalArrecadado
    FROM devedores d
    LEFT JOIN local_users u ON d.criadoPor = u.id
    WHERE d.fase = 'Pago' AND d.deletedAt IS NULL
    GROUP BY d.criadoPor, u.displayName, u.username
    ORDER BY totalArrecadado DESC
  `);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (result as unknown as any[])?.[0] ?? [];
  return rows.map((r: Record<string, unknown>) => ({
    nomeUsuario: String(r.nomeUsuario ?? 'Desconhecido'),
    totalPagamentos: Number(r.totalPagamentos ?? 0),
    totalArrecadado: Number(r.totalArrecadado ?? 0),
  }));
}

export async function deleteLocalUser(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(localUsers).where(eq(localUsers.id, id));
}

export async function countAdminUsers() {
  const db = await getDb();
  if (!db) return 0;
  const result = await db.select({ count: sql<number>`count(*)` }).from(localUsers).where(and(eq(localUsers.role, "admin"), eq(localUsers.ativo, true)));
  return Number(result[0]?.count ?? 0);
}

// ─── Devedores ────────────────────────────────────────────────────────────────

export async function listDevedores(opts?: { fase?: string; search?: string; busca?: string; tipo?: string; anoReferencia?: string; page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { data: [], total: 0, items: [], total_count: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 50;
  const offset = (page - 1) * pageSize;

  // Construir whereClause incrementalmente
  console.error('[listDevedores] opts:', JSON.stringify(opts));
  console.error('[listDevedores] opts.fase:', opts?.fase, 'tipo:', typeof opts?.fase);
  let whereClause: any = isNull(devedores.deletedAt);
  
  // Filtro de fase
  if (opts?.fase && opts.fase !== "Todos" && opts.fase !== "") {
    console.error('[listDevedores] ADICIONANDO FILTRO DE FASE:', opts.fase);
    whereClause = and(whereClause, eq(devedores.fase, opts.fase.trim() as any));
  } else {
    console.error('[listDevedores] FILTRO DE FASE NÃO ADICIONADO');
  }
  
  // Filtro de busca
  const searchTerm = opts?.search || opts?.busca;
  if (searchTerm) {
    const term = `%${searchTerm}%`;
    whereClause = and(whereClause, or(like(devedores.nome, term), like(devedores.cpfCnpj, term)));
  }
  
  // Filtro de tipo
  if (opts?.tipo && opts.tipo !== "") {
    whereClause = and(whereClause, eq(devedores.tipoDivida, opts.tipo as any));
  }
  
  // Filtro de ano
  if (opts?.anoReferencia && opts.anoReferencia !== "") {
    whereClause = and(whereClause, like(devedores.anoDivida, `%${opts.anoReferencia}%`));
  }

  const [data, countResult] = await Promise.all([
    db.select().from(devedores).where(whereClause).orderBy(devedores.id).limit(pageSize).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(devedores).where(whereClause),
  ]);
  
  const total = Number(countResult[0]?.count ?? 0);
  return { data, items: data, total, total_count: total };
}

export async function getDevedorById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(devedores).where(eq(devedores.id, id)).limit(1);
  if (result.length === 0) return null;
  
  const r = result[0];
  return {
    id: r.id,
    nome: r.nome,
    cpfCnpj: r.cpfCnpj,
    telefone: r.telefone,
    cadastroMunicipal: r.cadastroMunicipal,
    anoDivida: r.anoDivida,
    valorDivida: String(r.valorDivida ?? "0"),
    juros: String(r.juros ?? "0"),
    multas: String(r.multas ?? "0"),
    correcao: String(r.correcao ?? "0"),
    parcelamento: r.parcelamento,
    refis2025: r.refis2025,
    fase: r.fase,
    dataNotificacao: r.dataNotificacao ? r.dataNotificacao.toISOString() : null,
    fimNotificacao: r.fimNotificacao ? r.fimNotificacao.toISOString() : null,
    dataPagamento: r.dataPagamento ? r.dataPagamento.toISOString() : null,
    valorPago: String(r.valorPago ?? "0"),
    dataEnvioCartorio: r.dataEnvioCartorio ? r.dataEnvioCartorio.toISOString() : null,
    dataPagamentoCartorio: r.dataPagamentoCartorio ? r.dataPagamentoCartorio.toISOString() : null,
    tipoDivida: r.tipoDivida,
    criadoEm: r.criadoEm ? r.criadoEm.toISOString() : null,
    criadoPor: r.criadoPor,
    criadoPorNome: r.criadoPorNome,
    deletedAt: r.deletedAt ? r.deletedAt.toISOString() : null,
    deletadoPor: r.deletadoPor,
    deletadoPorNome: r.deletadoPorNome,
  };
}

export async function createDevedor(data: InsertDevedor) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(devedores).values(data);
  return result;
}

export async function updateDevedor(id: number, data: Partial<InsertDevedor>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(devedores).set(data).where(eq(devedores.id, id));
}

export async function deleteDevedor(id: number, deletadoPor?: number, deletadoPorNome?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(devedores).set({ deletedAt: new Date(), deletadoPor, deletadoPorNome }).where(eq(devedores.id, id));
}

export async function restoreDevedor(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(devedores).set({ deletedAt: null, deletadoPor: null, deletadoPorNome: null }).where(eq(devedores.id, id));
}

// ─── Histórico de Fases ────────────────────────────────────────────────────────

export async function createHistoricoFase(data: InsertHistoricoFase) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(historicoFases).values(data);
}

export async function listHistoricoFases(devedorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(historicoFases).where(eq(historicoFases.devedorId, devedorId)).orderBy(desc(historicoFases.createdAt));
}

// ─── Dashboard ────────────────────────────────────────────────────────────────

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return [];
  const result = await db.execute(sql`
    SELECT
      fase,
      COUNT(*) as count,
      COALESCE(SUM(valorDivida), 0) as total
    FROM devedores
    WHERE deletedAt IS NULL
    GROUP BY fase
    ORDER BY FIELD(fase, 'Pendente', 'Notificado', 'Refis/Parcelamento', 'Pago', 'Jurídico', 'Protestado')
  `);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (result as unknown as any[])?.[0] ?? [];
  return rows.map((r: Record<string, unknown>) => ({
    fase: String(r.fase ?? ''),
    count: Number(r.count ?? 0),
    total: Number(r.total ?? 0),
  }));
}

// ─── Alertas ────────────────────────────────────────────────────────────────

export async function getAlertas(diasSemRetorno: number = 30, diasAntecedencia: number = 7) {
  const db = await getDb();
  if (!db) return [];
  const result = await db.execute(sql`
    SELECT
      id, nome, cpfCnpj, valorDivida, fase, dataNotificacao, fimNotificacao
    FROM devedores
    WHERE deletedAt IS NULL
      AND fase IN ('Notificado', 'Refis/Parcelamento')
      AND (
        (fimNotificacao IS NOT NULL AND DATE(fimNotificacao) <= DATE_ADD(CURDATE(), INTERVAL ${diasAntecedencia} DAY))
        OR (dataNotificacao IS NOT NULL AND DATE(dataNotificacao) <= DATE_SUB(CURDATE(), INTERVAL ${diasSemRetorno} DAY))
      )
    ORDER BY fimNotificacao ASC, dataNotificacao ASC
  `);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (result as unknown as any[])?.[0] ?? [];
  return rows.map((r: Record<string, unknown>) => ({
    id: Number(r.id ?? 0),
    nome: String(r.nome ?? ''),
    cpfCnpj: String(r.cpfCnpj ?? ''),
    valorDivida: Number(r.valorDivida ?? 0),
    fase: String(r.fase ?? ''),
    dataNotificacao: r.dataNotificacao ? new Date(r.dataNotificacao as string).toISOString() : null,
    fimNotificacao: r.fimNotificacao ? new Date(r.fimNotificacao as string).toISOString() : null,
  }));
}

// ─── Lixeira ────────────────────────────────────────────────────────────────

export async function listLixeira(opts?: { page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { data: [], total: 0, items: [], total_count: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 50;
  const offset = (page - 1) * pageSize;

  const [data, countResult] = await Promise.all([
    db.select().from(devedores).where(sql`${devedores.deletedAt} IS NOT NULL`).orderBy(desc(devedores.deletedAt)).limit(pageSize).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(devedores).where(sql`${devedores.deletedAt} IS NOT NULL`),
  ]);

  const total = Number(countResult[0]?.count ?? 0);
  return { data, items: data, total, total_count: total };
}

// ─── Tipos de Dívida ────────────────────────────────────────────────────────

export async function listTiposDivida() {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(tiposDivida).orderBy(tiposDivida.nome);
}

export async function createTipoDivida(data: InsertTipoDivida) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(tiposDivida).values(data);
}

export async function updateTipoDivida(id: number, data: Partial<InsertTipoDivida>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(tiposDivida).set(data).where(eq(tiposDivida.id, id));
}

export async function deleteTipoDivida(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(tiposDivida).where(eq(tiposDivida.id, id));
}

// ─── Auditoria ────────────────────────────────────────────────────────────────

export async function createAuditoria(data: { acao: string; tabela: string; registroId: number; usuarioId?: number; usuarioNome?: string; detalhes?: string }) {
  const db = await getDb();
  if (!db) return;
  try {
    await db.insert(auditoria).values({
      acao: data.acao,
      tabela: data.tabela,
      registroId: data.registroId,
      usuarioId: data.usuarioId,
      usuarioNome: data.usuarioNome,
      detalhes: data.detalhes,
    });
  } catch (error) {
    console.error("[Database] Failed to create auditoria:", error);
  }
}

export async function listAuditoria(opts?: { page?: number; pageSize?: number }) {
  const db = await getDb();
  if (!db) return { data: [], total: 0, items: [], total_count: 0 };
  const page = opts?.page ?? 1;
  const pageSize = opts?.pageSize ?? 50;
  const offset = (page - 1) * pageSize;

  const [data, countResult] = await Promise.all([
    db.select().from(auditoria).orderBy(desc(auditoria.createdAt)).limit(pageSize).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(auditoria),
  ]);

  const total = Number(countResult[0]?.count ?? 0);
  return { data, items: data, total, total_count: total };
}


// ─── Auditoria ────────────────────────────────────────────────────────────────
export async function registrarAuditoria(data: {
  acao: string;
  descricao: string;
  usuarioId?: number;
  usuarioNome?: string;
  ip?: string;
  devedorId?: number;
  devedorNome?: string;
  dadosExtras?: string;
}): Promise<void> {
  const db = await getDb();
  if (!db) {
    console.warn("[Auditoria] Database not available, skipping audit log");
    return;
  }

  try {
    await db.insert(auditoria).values({
      acao: data.acao,
      descricao: data.descricao,
      usuarioId: data.usuarioId,
      usuarioNome: data.usuarioNome,
      ip: data.ip,
      devedorId: data.devedorId,
      devedorNome: data.devedorNome,
      dadosExtras: data.dadosExtras,
    });
  } catch (error) {
    console.warn("[Auditoria] Failed to insert audit log:", error);
  }
}


// ─── Arrecadação ──────────────────────────────────────────────────────────────
export async function listaPagamentos(filtroAno?: string) {
  const db = await getDb();
  if (!db) return [];

  try {
    let query = db
      .select({
        id: devedores.id,
        nome: devedores.nome,
        dataPagamento: devedores.dataPagamento,
        valorPago: devedores.valorPago,
        anoDivida: devedores.anoDivida,
      })
      .from(devedores)
      .where(
        and(
          isNull(devedores.deletedAt),
          // Apenas devedores com pagamento registrado
          or(
            sql`${devedores.valorPago} > 0`,
            sql`${devedores.dataPagamento} IS NOT NULL`
          )
        )
      );

    // Filtro por ano se fornecido
    if (filtroAno && filtroAno !== "") {
      query = query.where(like(devedores.anoDivida, `%${filtroAno}%`));
    }

    const result = await query
      .orderBy(desc(devedores.dataPagamento))
      .limit(1000);

    return result;
  } catch (error) {
    console.warn("[listaPagamentos] Erro ao listar pagamentos:", error);
    return [];
  }
}
