import crypto from "crypto";
import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  Devedor,
  InsertDevedor,
  InsertHistoricoFase,
  InsertLocalUser,
  InsertUser,
  devedores,
  historicoFases,
  localUsers,
  users,
} from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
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

export async function updateLocalUser(id: number, data: { displayName?: string; role?: "admin" | "editor" | "viewer"; ativo?: boolean; password?: string }) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const updateData: Partial<InsertLocalUser> = {};
  if (data.displayName !== undefined) updateData.displayName = data.displayName;
  if (data.role !== undefined) updateData.role = data.role;
  if (data.ativo !== undefined) updateData.ativo = data.ativo;
  if (data.password !== undefined) updateData.passwordHash = hashPassword(data.password);
  if (Object.keys(updateData).length > 0) {
    await db.update(localUsers).set(updateData).where(eq(localUsers.id, id));
  }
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

  const conditions = [];
  if (opts?.fase && opts.fase !== "Todos" && opts.fase !== "") {
    conditions.push(eq(devedores.fase, opts.fase as Devedor["fase"]));
  }
  const searchTerm = opts?.search || opts?.busca;
  if (searchTerm) {
    const term = `%${searchTerm}%`;
    conditions.push(or(like(devedores.nome, term), like(devedores.cpfCnpj, term)));
  }
  if (opts?.tipo && opts.tipo !== "") {
    conditions.push(eq(devedores.tipoDivida, opts.tipo as any));
  }
  if (opts?.anoReferencia && opts.anoReferencia !== "") {
    conditions.push(like(devedores.anoDivida, `%${opts.anoReferencia}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [data, countResult] = await Promise.all([
    db.select().from(devedores).where(whereClause).orderBy(devedores.nome).limit(pageSize).offset(offset),
    db.select({ count: sql<number>`count(*)` }).from(devedores).where(whereClause),
  ]);

  const total = Number(countResult[0]?.count ?? 0);
  return { data, items: data, total, total_count: total };
}

export async function getDevedorById(id: number) {
  const db = await getDb();
  if (!db) return null;
  const result = await db.select().from(devedores).where(eq(devedores.id, id)).limit(1);
  return result.length > 0 ? result[0] : null;
}

export async function createDevedor(data: InsertDevedor) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const result = await db.insert(devedores).values(data);
  return result[0].insertId;
}

export async function updateDevedor(id: number, data: Partial<InsertDevedor>) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(devedores).set(data).where(eq(devedores.id, id));
}

export async function deleteDevedor(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(devedores).where(eq(devedores.id, id));
}

export async function bulkImportDevedores(items: InsertDevedor[]) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Inserir em lotes de 100
  const batchSize = 100;
  let inserted = 0;
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await db.insert(devedores).values(batch);
    inserted += batch.length;
  }
  return inserted;
}

export async function getDashboardStats() {
  const db = await getDb();
  if (!db) return null;
  const result = await db
    .select({
      fase: devedores.fase,
      count: sql<number>`count(*)`,
      total: sql<number>`sum(valorDivida)`,
    })
    .from(devedores)
    .groupBy(devedores.fase);
  return result;
}

// ─── Importação inteligente ─────────────────────────────────────────────────────

/**
 * Importa devedores de um novo Excel sem duplicar credores já existentes.
 * Regras:
 * - Se CPF/CNPJ já existe no banco: ignora (preserva fase e histórico)
 * - Se não existe: insere como novo devedor na fase Pendente
 * Retorna: { inserted, skipped, total }
 */
export async function smartImportDevedores(
  items: Array<{
    nome: string;
    cpfCnpj?: string;
    cadastroMunicipal?: string;
    anoDivida?: string;
    valorDivida?: string;
    parcelamento?: string;
    refis2025?: string;
    tipoDivida?: "IPTU" | "Taxa de Lixo" | "Horas Máquinas" | "ISS" | "Outras";
  }>,
  criadoPor: number
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Buscar todos os CPF/CNPJs existentes no banco
  const existentes = await db.select({ cpfCnpj: devedores.cpfCnpj, nome: devedores.nome }).from(devedores);
  const cpfCnpjSet = new Set(existentes.map((e) => (e.cpfCnpj ?? "").trim().replace(/\D/g, "")));
  const nomeSet = new Set(existentes.map((e) => (e.nome ?? "").trim().toLowerCase()));

  const novos: InsertDevedor[] = [];
  let skipped = 0;

  for (const item of items) {
    const cpfCnpjNorm = (item.cpfCnpj ?? "").trim().replace(/\D/g, "");
    const nomeNorm = (item.nome ?? "").trim().toLowerCase();

    // Verificar duplicata por CPF/CNPJ (se tiver) ou por nome exato
    const isDuplicate =
      (cpfCnpjNorm.length > 0 && cpfCnpjSet.has(cpfCnpjNorm)) ||
      (cpfCnpjNorm.length === 0 && nomeSet.has(nomeNorm));

    if (isDuplicate) {
      skipped++;
      continue;
    }

    novos.push({
      nome: item.nome,
      cpfCnpj: item.cpfCnpj,
      cadastroMunicipal: item.cadastroMunicipal,
      anoDivida: item.anoDivida,
      valorDivida: item.valorDivida ?? "0",
      parcelamento: item.parcelamento,
      refis2025: item.refis2025,
      tipoDivida: item.tipoDivida,
      fase: "Pendente",
      importado: true,
      criadoPor,
    });

    // Adicionar ao set para evitar duplicatas dentro do próprio arquivo
    if (cpfCnpjNorm.length > 0) cpfCnpjSet.add(cpfCnpjNorm);
    else nomeSet.add(nomeNorm);
  }

  // Inserir em lotes de 100
  let inserted = 0;
  const batchSize = 100;
  for (let i = 0; i < novos.length; i += batchSize) {
    const batch = novos.slice(i, i + batchSize);
    await db.insert(devedores).values(batch);
    inserted += batch.length;
  }

  return { inserted, skipped, total: items.length };
}

// ─── Arrecadação ──────────────────────────────────────────────────────────────

/**
 * Retorna arrecadação por ano de dívida:
 * - Total de pessoas que pagaram (fase = Pago)
 * - Valor total da dívida dessas pessoas
 * - Valor efetivamente pago (valorPago)
 */
export async function getArrecadacaoPorAno() {
  const db = await getDb();
  if (!db) return [];

  // Extrai o ano mais recente do campo anoDivida (que pode ter formatos como "2005-2024", "2006/2024", "2024", etc.)
  // Usa subquery para poder usar alias no GROUP BY (MySQL não permite alias diretamente)
  type AnoRow = { ano_extraido: number; total_pessoas: number; total_valor_divida: number; pessoas_pagas: number; valor_arrecadado: number };
  const result = await db.execute(sql`
    SELECT
      ano_extraido,
      SUM(total_pessoas) AS total_pessoas,
      SUM(total_valor_divida) AS total_valor_divida,
      SUM(pessoas_pagas) AS pessoas_pagas,
      SUM(valor_arrecadado) AS valor_arrecadado
    FROM (
      SELECT
        COALESCE(
          NULLIF(
            CAST(
              TRIM(
                SUBSTRING_INDEX(
                  REGEXP_REPLACE(COALESCE(anoDivida, ''), '[^0-9]', ' '),
                  ' ',
                  -1
                )
              ) AS UNSIGNED
            ),
            0
          ),
          NULL
        ) AS ano_extraido,
        1 AS total_pessoas,
        COALESCE(valorDivida, 0) AS total_valor_divida,
        CASE WHEN fase = 'Pago' THEN 1 ELSE 0 END AS pessoas_pagas,
        CASE WHEN fase = 'Pago' THEN COALESCE(valorPago, valorDivida, 0) ELSE 0 END AS valor_arrecadado
      FROM devedores
    ) sub
    GROUP BY ano_extraido
    ORDER BY ano_extraido DESC
  `) as unknown as [AnoRow[], unknown];

  const rows: AnoRow[] = Array.isArray(result[0]) ? (result[0] as AnoRow[]) : (result as unknown as AnoRow[]);

  return rows.map((r) => ({
    ano: r.ano_extraido && Number(r.ano_extraido) > 1900 ? String(r.ano_extraido) : "Sem ano",
    totalPessoas: Number(r.total_pessoas),
    totalValorDivida: Number(r.total_valor_divida ?? 0),
    pessoasPagas: Number(r.pessoas_pagas ?? 0),
    valorArrecadado: Number(r.valor_arrecadado ?? 0),
  }));
}

/**
 * Retorna arrecadação por tipo de dívida.
 */
export async function getArrecadacaoPorTipo() {
  const db = await getDb();
  if (!db) return [];

  const result = await db
    .select({
      tipoDivida: devedores.tipoDivida,
      totalPessoas: sql<number>`count(*)`,
      totalValorDivida: sql<number>`sum(valorDivida)`,
      pessoasPagas: sql<number>`sum(case when fase = 'Pago' then 1 else 0 end)`,
      valorArrecadado: sql<number>`sum(case when fase = 'Pago' then coalesce(valorPago, valorDivida) else 0 end)`,
    })
    .from(devedores)
    .groupBy(devedores.tipoDivida)
    .orderBy(devedores.tipoDivida);

  return result.map((r) => ({
    tipo: r.tipoDivida ?? "Outras",
    totalPessoas: Number(r.totalPessoas),
    totalValorDivida: Number(r.totalValorDivida ?? 0),
    pessoasPagas: Number(r.pessoasPagas ?? 0),
    valorArrecadado: Number(r.valorArrecadado ?? 0),
  }));
}

// ─── Histórico de fases ───────────────────────────────────────────────────────

export async function addHistoricoFase(data: InsertHistoricoFase) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.insert(historicoFases).values(data);
}

export async function getHistoricoByDevedor(devedorId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(historicoFases).where(eq(historicoFases.devedorId, devedorId)).orderBy(desc(historicoFases.createdAt));
}
