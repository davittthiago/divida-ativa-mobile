import { and, asc, count, desc, eq, gt, isNull, like, ne, or, sql, sum } from "drizzle-orm";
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

    if (user.name) { values.name = user.name; updateSet.name = user.name; }
    if (user.email) { values.email = user.email; updateSet.email = user.email; }
    if (user.loginMethod) { values.loginMethod = user.loginMethod; updateSet.loginMethod = user.loginMethod; }
    if (user.role) { values.role = user.role; updateSet.role = user.role; }

    updateSet.lastSignedIn = new Date();

    await db
      .insert(users)
      .values(values)
      .onDuplicateKeyUpdate({ set: updateSet });
  } catch (error) {
    console.warn("[Database] Failed to upsert user:", error);
  }
}

// ─── Local users (username/password) ───────────────────────────────────────────

export async function createLocalUser(data: InsertLocalUser): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.insert(localUsers).values(data);
  } catch (error) {
    console.warn("[Database] Failed to create local user:", error);
    throw error;
  }
}

export async function getLocalUserByUsername(username: string): Promise<InsertLocalUser | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    const result = await db.select().from(localUsers).where(eq(localUsers.username, username)).limit(1);
    return result[0] ?? null;
  } catch (error) {
    console.warn("[Database] Failed to get local user by username:", error);
    return null;
  }
}

export async function getLocalUserById(id: number): Promise<InsertLocalUser | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    const result = await db.select().from(localUsers).where(eq(localUsers.id, id)).limit(1);
    return result[0] ?? null;
  } catch (error) {
    console.warn("[Database] Failed to get local user by id:", error);
    return null;
  }
}

// ─── Devedores ────────────────────────────────────────────────────────────────

export async function createDevedor(data: InsertDevedor): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.insert(devedores).values(data);
  } catch (error) {
    console.warn("[Database] Failed to create devedor:", error);
    throw error;
  }
}

export async function getDevedorById(id: number): Promise<Devedor | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    const result = await db.select().from(devedores).where(eq(devedores.id, id)).limit(1);
    return result[0] ?? null;
  } catch (error) {
    console.warn("[Database] Failed to get devedor by id:", error);
    return null;
  }
}

export async function updateDevedor(id: number, data: Partial<InsertDevedor>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.update(devedores).set(data).where(eq(devedores.id, id));
  } catch (error) {
    console.warn("[Database] Failed to update devedor:", error);
    throw error;
  }
}

export async function deleteDevedor(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.update(devedores).set({ deletedAt: new Date() }).where(eq(devedores.id, id));
  } catch (error) {
    console.warn("[Database] Failed to delete devedor:", error);
    throw error;
  }
}

export async function restoreDevedor(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.update(devedores).set({ deletedAt: null }).where(eq(devedores.id, id));
  } catch (error) {
    console.warn("[Database] Failed to restore devedor:", error);
    throw error;
  }
}

export async function listDevedores(opts?: {
  fase?: string;
  search?: string;
  tipo?: string;
  anoReferencia?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ items: Devedor[]; total: number; total_count: number }> {
  const db = await getDb();
  if (!db) return { items: [], total: 0, total_count: 0 };

  try {
    const conditions: any[] = [isNull(devedores.deletedAt)];

    // Filtro por fase
    if (opts?.fase && opts.fase !== "Todos" && opts.fase !== "") {
      conditions.push(eq(devedores.fase, opts.fase as Devedor["fase"]));
    }

    // Filtro por busca (nome ou CPF/CNPJ)
    if (opts?.search && opts.search !== "") {
      conditions.push(
        or(
          like(devedores.nome, `%${opts.search}%`),
          like(devedores.cpfCnpj, `%${opts.search}%`)
        )
      );
    }

    // Filtro por tipo de dívida
    if (opts?.tipo && opts.tipo !== "" && opts.tipo !== "Todos") {
      conditions.push(eq(devedores.tipoDivida, opts.tipo as TipoDivida));
    }

    // Filtro por ano
    if (opts?.anoReferencia && opts.anoReferencia !== "") {
      conditions.push(like(devedores.anoDivida, `%${opts.anoReferencia}%`));
    }

    const whereClause = conditions.length > 1 ? and(...conditions) : conditions[0];

    const page = opts?.page ?? 1;
    const pageSize = opts?.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const [data, countResult] = await Promise.all([
      db.select().from(devedores).where(whereClause).orderBy(asc(devedores.nome)).limit(pageSize).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(devedores).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count ?? 0);
    return { items: data, total, total_count: total };
  } catch (error) {
    console.warn("[listDevedores] Erro ao listar devedores:", error);
    return { items: [], total: 0, total_count: 0 };
  }
}

// ─── Histórico de Fases ────────────────────────────────────────────────────────

export async function createHistoricoFase(data: InsertHistoricoFase): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.insert(historicoFases).values(data);
  } catch (error) {
    console.warn("[Database] Failed to create histórico fase:", error);
    throw error;
  }
}

export async function getHistoricoFaseByDevedorId(devedorId: number): Promise<InsertHistoricoFase[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db.select().from(historicoFases).where(eq(historicoFases.devedorId, devedorId)).orderBy(desc(historicoFases.createdAt));
    return result;
  } catch (error) {
    console.warn("[Database] Failed to get histórico fase:", error);
    return [];
  }
}

// Alias para compatibilidade com o frontend
export async function getHistoricoByDevedor(devedorId: number): Promise<InsertHistoricoFase[]> {
  return getHistoricoFaseByDevedorId(devedorId);
}

// ─── Tipos de Dívida ──────────────────────────────────────────────────────────

export async function createTipoDivida(data: InsertTipoDivida): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.insert(tiposDivida).values(data);
  } catch (error) {
    console.warn("[Database] Failed to create tipo dívida:", error);
    throw error;
  }
}

export async function getTiposDivida(): Promise<TipoDivida[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db.select().from(tiposDivida);
    return result;
  } catch (error) {
    console.warn("[Database] Failed to get tipos dívida:", error);
    return [];
  }
}

// ─── Arrecadação ──────────────────────────────────────────────────────────────

export async function getArrecadacaoPorAno() {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db
      .select({
        anoDivida: devedores.anoDivida,
        totalPessoas: sql<number>`COUNT(DISTINCT ${devedores.id})`,
        totalArrecadado: sql<string>`SUM(${devedores.valorPago})`,
      })
      .from(devedores)
      .where(and(isNull(devedores.deletedAt), sql`${devedores.valorPago} > 0`))
      .groupBy(devedores.anoDivida)
      .orderBy(desc(devedores.anoDivida));

    return result;
  } catch (error) {
    console.warn("[getArrecadacaoPorAno] Erro:", error);
    return [];
  }
}

export async function getArrecadacaoPorTipo() {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db
      .select({
        tipoDivida: devedores.tipoDivida,
        totalPessoas: sql<number>`COUNT(DISTINCT ${devedores.id})`,
        totalArrecadado: sql<string>`SUM(${devedores.valorPago})`,
      })
      .from(devedores)
      .where(and(isNull(devedores.deletedAt), sql`${devedores.valorPago} > 0`))
      .groupBy(devedores.tipoDivida)
      .orderBy(desc(sql`SUM(${devedores.valorPago})`));

    return result;
  } catch (error) {
    console.warn("[getArrecadacaoPorTipo] Erro:", error);
    return [];
  }
}

export async function arrecadacaoPorUsuario() {
  const db = await getDb();
  if (!db) return [];

  try {
    // Query SQL que retorna todos os usuários que fizeram movimentação com seus nomes e arrecadação
    const result = await db.execute(sql`
      SELECT 
        COALESCE(u.name, 'Desconhecido') as nomeUsuario,
        COUNT(CASE WHEN d.valorPago > 0 THEN 1 END) as totalPagamentos,
        COALESCE(SUM(CASE WHEN d.valorPago > 0 THEN d.valorPago ELSE 0 END), 0) as totalArrecadado
      FROM (
        SELECT DISTINCT atualizadoPor FROM devedores WHERE deletedAt IS NULL
      ) AS usuarios_ativos
      LEFT JOIN devedores d ON d.atualizadoPor = usuarios_ativos.atualizadoPor AND d.deletedAt IS NULL
      LEFT JOIN users u ON u.id = usuarios_ativos.atualizadoPor
      GROUP BY usuarios_ativos.atualizadoPor, u.id, u.name
      ORDER BY usuarios_ativos.atualizadoPor
    `);

    return result[0] as any[];
  } catch (error) {
    console.warn("[arrecadacaoPorUsuario] Erro:", error);
    return [];
  }
}

export async function listaPagamentos(filtroAno?: string) {
  const db = await getDb();
  if (!db) return [];

  try {
    let query = db
      .select({
        id: devedores.id,
        nome: devedores.nome,
        cpfCnpj: devedores.cpfCnpj,
        dataPagamento: devedores.dataPagamento,
        valorDivida: devedores.valorDivida,
        juros: devedores.juros,
        multas: devedores.multas,
        correcao: devedores.correcao,
        valorPago: devedores.valorPago,
        anoDivida: devedores.anoDivida,
        fase: devedores.fase,
        tipoDivida: devedores.tipoDivida,
      })
      .from(devedores)
      .where(
        and(
          isNull(devedores.deletedAt),
          or(
            sql`${devedores.valorPago} > 0`,
            sql`${devedores.dataPagamento} IS NOT NULL`
          )
        )
      );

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

// ─── Alertas ──────────────────────────────────────────────────────────────────

export async function getAlertas(diasSemRetorno: number = 30, diasAntecedencia: number = 7) {
  const db = await getDb();
  if (!db) return [];

  try {
    const hoje = new Date();
    const dataLimite = new Date(hoje.getTime() - diasSemRetorno * 24 * 60 * 60 * 1000);

    const result = await db
      .select({
        id: devedores.id,
        nome: devedores.nome,
        cpfCnpj: devedores.cpfCnpj,
        fase: devedores.fase,
        tipoDivida: devedores.tipoDivida,
        dataNotificacao: devedores.dataNotificacao,
        fimNotificacao: devedores.fimNotificacao,
        valorDivida: devedores.valorDivida,
        diasDesdeNotificacao: sql<number>`DATEDIFF(CURDATE(), ${devedores.dataNotificacao})`,
        urgencia: sql<string>`CASE 
          WHEN ${devedores.fimNotificacao} IS NOT NULL AND ${devedores.fimNotificacao} < CURDATE() THEN 'critica'
          WHEN ${devedores.fimNotificacao} IS NOT NULL AND ${devedores.fimNotificacao} <= DATE_ADD(CURDATE(), INTERVAL ${diasAntecedencia} DAY) THEN 'alta'
          WHEN ${devedores.dataNotificacao} IS NOT NULL AND ${devedores.dataNotificacao} < DATE_SUB(CURDATE(), INTERVAL ${diasSemRetorno} DAY) THEN 'media'
          ELSE 'normal'
        END`,
      })
      .from(devedores)
      .where(
        and(
          isNull(devedores.deletedAt),
          ne(devedores.fase, 'Pago'),
          or(
            sql`${devedores.fimNotificacao} IS NOT NULL AND ${devedores.fimNotificacao} < CURDATE()`,
            sql`${devedores.fimNotificacao} IS NOT NULL AND ${devedores.fimNotificacao} <= DATE_ADD(CURDATE(), INTERVAL ${diasAntecedencia} DAY)`,
            sql`${devedores.dataNotificacao} IS NOT NULL AND ${devedores.dataNotificacao} < DATE_SUB(CURDATE(), INTERVAL ${diasSemRetorno} DAY)`
          )
        )
      );

    return result;
  } catch (error) {
    console.warn("[getAlertas] Erro ao obter alertas:", error);
    return [];
  }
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

export async function listarAuditoria(opts: {
  page?: number;
  pageSize?: number;
  acao?: string;
  usuarioId?: number;
  devedorId?: number;
  dataInicio?: string;
  dataFim?: string;
  busca?: string;
}): Promise<{ data: any[]; items: any[]; total: number; total_count: number }> {
  const db = await getDb();
  if (!db) return { data: [], items: [], total: 0, total_count: 0 };

  try {
    const conditions: any[] = [];

    if (opts.acao) {
      conditions.push(eq(auditoria.acao, opts.acao));
    }

    if (opts.usuarioId) {
      conditions.push(eq(auditoria.usuarioId, opts.usuarioId));
    }

    if (opts.devedorId) {
      conditions.push(eq(auditoria.devedorId, opts.devedorId));
    }

    if (opts.busca) {
      conditions.push(
        or(
          like(auditoria.usuarioNome, `%${opts.busca}%`),
          like(auditoria.devedorNome, `%${opts.busca}%`),
          like(auditoria.descricao, `%${opts.busca}%`)
        )
      );
    }

    const whereClause = conditions.length > 1 ? and(...conditions) : conditions[0];

    const page = opts?.page ?? 1;
    const pageSize = opts?.pageSize ?? 50;
    const offset = (page - 1) * pageSize;

    const [data, countResult] = await Promise.all([
      db.select().from(auditoria).where(whereClause).orderBy(desc(auditoria.createdAt)).limit(pageSize).offset(offset),
      db.select({ count: sql<number>`count(*)` }).from(auditoria).where(whereClause),
    ]);

    const total = Number(countResult[0]?.count ?? 0);
    return { data, items: data, total, total_count: total };
  } catch (error) {
    console.warn("[listarAuditoria] Erro ao listar auditoria:", error);
    return { data: [], items: [], total: 0, total_count: 0 };
  }
}


// ─── Usuários Locais ──────────────────────────────────────────────────────────

export async function listLocalUsers(): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db
      .select({
        id: localUsers.id,
        username: localUsers.username,
        displayName: localUsers.displayName,
        role: localUsers.role,
        ativo: localUsers.ativo,
        createdAt: localUsers.createdAt,
        lastLoginAt: localUsers.lastLoginAt,
      })
      .from(localUsers)
      .orderBy(desc(localUsers.createdAt));

    return result;
  } catch (error) {
    console.warn("[listLocalUsers] Erro ao listar usuários:", error);
    return [];
  }
}

export async function updateLocalUser(id: number, data: Partial<InsertLocalUser>): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    const updateData: Record<string, any> = {};

    if (data.username) updateData.username = data.username;
    if (data.displayName) updateData.displayName = data.displayName;
    if (data.role) updateData.role = data.role;
    if (data.ativo !== undefined) updateData.ativo = data.ativo;
    if (data.passwordHash) updateData.passwordHash = data.passwordHash;
    if (data.password) {
      // Hash password if provided
      const crypto = await import("crypto");
      updateData.passwordHash = crypto.createHash("sha256").update(data.password).digest("hex");
    }

    if (Object.keys(updateData).length === 0) return;

    await db.update(localUsers).set(updateData).where(eq(localUsers.id, id));
  } catch (error) {
    console.warn("[updateLocalUser] Erro ao atualizar usuário:", error);
    throw error;
  }
}

export async function deleteLocalUser(id: number): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.delete(localUsers).where(eq(localUsers.id, id));
  } catch (error) {
    console.warn("[deleteLocalUser] Erro ao deletar usuário:", error);
    throw error;
  }
}

// ─── Tipos de Dívida ──────────────────────────────────────────────────────────

export async function listarTiposDivida(): Promise<TipoDivida[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db.select().from(tiposDivida).orderBy(desc(tiposDivida.id));
    return result;
  } catch (error) {
    console.warn("[listarTiposDivida] Erro ao listar tipos de dívida:", error);
    return [];
  }
}

export async function criarTipoDivida(nome: string, descricao: string): Promise<{ success: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.insert(tiposDivida).values({
      nome,
      descricao: descricao || null,
    });
    return { success: true };
  } catch (error) {
    console.warn("[criarTipoDivida] Erro ao criar tipo de dívida:", error);
    throw error;
  }
}

export async function atualizarTipoDivida(id: number, nome?: string, descricao?: string): Promise<{ success: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    const updateData: Record<string, any> = {};
    if (nome) updateData.nome = nome;
    if (descricao !== undefined) updateData.descricao = descricao || null;

    if (Object.keys(updateData).length === 0) return { success: true };

    await db.update(tiposDivida).set(updateData).where(eq(tiposDivida.id, id));
    return { success: true };
  } catch (error) {
    console.warn("[atualizarTipoDivida] Erro ao atualizar tipo de dívida:", error);
    throw error;
  }
}

export async function deletarTipoDivida(id: number): Promise<{ success: boolean }> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    await db.delete(tiposDivida).where(eq(tiposDivida.id, id));
    return { success: true };
  } catch (error) {
    console.warn("[deletarTipoDivida] Erro ao deletar tipo de dívida:", error);
    throw error;
  }
}


// ─── Autenticação de Usuários Locais ───────────────────────────────────────────

export async function authenticateLocalUser(username: string, password: string): Promise<InsertLocalUser | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    const user = await getLocalUserByUsername(username);
    if (!user) return null;

    // Hash password for comparison
    const crypto = await import("crypto");
    const hashedPassword = crypto.createHash("sha256").update(password).digest("hex");

    if (user.passwordHash !== hashedPassword) return null;

    // Update last login time
    await db.update(localUsers).set({ lastLoginAt: new Date() }).where(eq(localUsers.id, user.id));

    return user;
  } catch (error) {
    console.warn("[authenticateLocalUser] Erro ao autenticar usuário:", error);
    return null;
  }
}


// ─── Funções de OAuth ─────────────────────────────────────────────────────────

export async function getUserByOpenId(openId: string): Promise<any | null> {
  const db = await getDb();
  if (!db) return null;

  try {
    // Placeholder para integração OAuth futura
    return null;
  } catch (error) {
    console.warn("[getUserByOpenId] Erro:", error);
    return null;
  }
}



// ─── Dashboard ────────────────────────────────────────────────────────────────

export async function getDashboardStats(): Promise<any[]> {
  const db = await getDb();
  if (!db) return [];

  try {
    const result = await db
      .select({
        fase: devedores.fase,
        count: sql<number>`count(*)`,
        total: sql<number>`SUM(${devedores.valorDivida})`,
      })
      .from(devedores)
      .where(isNull(devedores.deletedAt))
      .groupBy(devedores.fase);

    return result.map(r => ({
      fase: r.fase,
      count: r.count ?? 0,
      total: r.total ?? 0,
    }));
  } catch (error) {
    console.warn("[getDashboardStats] Erro:", error);
    return [];
  }
}

// ─── Histórico de Fase ────────────────────────────────────────────────────────

export async function addHistoricoFase(data: { devedorId: number; faseAnterior: string; faseNova?: string; motivo?: string }): Promise<void> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    // Placeholder para histórico de mudanças de fase
    // Será implementado quando houver tabela de histórico
    console.log("[addHistoricoFase] Mudança de fase registrada:", data);
  } catch (error) {
    console.warn("[addHistoricoFase] Erro:", error);
    throw error;
  }
}

// ─── Importação em Massa ──────────────────────────────────────────────────────

export async function bulkImportDevedores(items: any[]): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    let count = 0;
    for (const item of items) {
      try {
        await db.insert(devedores).values({
          nome: item.nome,
          cpfCnpj: item.cpfCnpj,
          endereco: item.endereco,
          telefone: item.telefone,
          email: item.email,
          valorDivida: item.valorDivida || 0,
          juros: item.juros || 0,
          multas: item.multas || 0,
          correcao: item.correcao || 0,
          anoDivida: item.anoDivida,
          fase: item.fase || "Pendente",
        });
        count++;
      } catch (e) {
        console.warn("[bulkImportDevedores] Erro ao importar item:", e);
      }
    }
    return count;
  } catch (error) {
    console.warn("[bulkImportDevedores] Erro:", error);
    throw error;
  }
}

export async function smartImportDevedores(input: any, usuarioId: number): Promise<any> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  try {
    // Placeholder para importação inteligente com validação
    const count = await bulkImportDevedores(input.items || []);
    
    db.registrarAuditoria({
      acao: "importacao_devedores",
      descricao: `${count} devedores importados`,
      usuarioId,
      usuarioNome: "Sistema",
      ip: "127.0.0.1",
    }).catch(() => {});

    return { success: true, count };
  } catch (error) {
    console.warn("[smartImportDevedores] Erro:", error);
    throw error;
  }
}
