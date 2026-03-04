import crypto from "crypto";
import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { enviarEmailNotificacao, enviarEmailConfirmacaoPagamento, enviarEmailAlertaCritico } from "./email";
import {
  Devedor,
  InsertDevedor,
  InsertHistoricoFase,
  InsertLocalUser,
  InsertUser,
  auditoria,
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

  const { isNull } = await import("drizzle-orm");
  const conditions = [
    // Excluir devedores na lixeira (soft delete)
    isNull(devedores.deletedAt),
  ];
  if (opts?.fase && opts.fase !== "Todos" && opts.fase !== "") {
    conditions.push(eq(devedores.fase, opts.fase as Devedor["fase"]));
  }
  const searchTerm = opts?.search || opts?.busca;
  if (searchTerm) {
    const term = `%${searchTerm}%`;
    const searchCond = or(like(devedores.nome, term), like(devedores.cpfCnpj, term));
    if (searchCond) conditions.push(searchCond);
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

export async function deleteDevedor(id: number, usuarioId?: number, usuarioNome?: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  // Soft delete: marca como excluído em vez de apagar
  await db.update(devedores).set({
    deletedAt: new Date(),
    deletadoPor: usuarioId ?? null,
    deletadoPorNome: usuarioNome ?? null,
  }).where(eq(devedores.id, id));
}

export async function getLixeira() {
  const db = await getDb();
  if (!db) return [];
  const { isNotNull } = await import("drizzle-orm");
  return db
    .select({
      id: devedores.id,
      nome: devedores.nome,
      cpfCnpj: devedores.cpfCnpj,
      valorDivida: devedores.valorDivida,
      fase: devedores.fase,
      tipoDivida: devedores.tipoDivida,
      deletedAt: devedores.deletedAt,
      deletadoPorNome: devedores.deletadoPorNome,
    })
    .from(devedores)
    .where(isNotNull(devedores.deletedAt))
    .orderBy(desc(devedores.deletedAt));
}

export async function restaurarDevedor(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.update(devedores).set({
    deletedAt: null,
    deletadoPor: null,
    deletadoPorNome: null,
  }).where(eq(devedores.id, id));
}

export async function excluirDefinitivo(id: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  await db.delete(devedores).where(eq(devedores.id, id));
}

export async function esvaziarLixeira(): Promise<number> {
  const db = await getDb();
  if (!db) throw new Error("Database not available");
  const { isNotNull } = await import("drizzle-orm");
  // Conta quantos itens serão apagados
  const itens = await db
    .select({ id: devedores.id })
    .from(devedores)
    .where(isNotNull(devedores.deletedAt));
  if (itens.length === 0) return 0;
  // Apaga todos os registros com deletedAt preenchido
  await db.delete(devedores).where(isNotNull(devedores.deletedAt));
  return itens.length;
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
  const { isNull: isNullDash } = await import("drizzle-orm");
  const result = await db
    .select({
      fase: devedores.fase,
      count: sql<number>`count(*)`,
      // Para fase Pago: usa valorPago (valor efetivamente recebido)
      // Para demais fases: usa valorDivida (valor em aberto)
      total: sql<number>`SUM(CASE WHEN fase = 'Pago' THEN COALESCE(valorPago, valorDivida) ELSE valorDivida END)`,
    })
    .from(devedores)
    .where(isNullDash(devedores.deletedAt))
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

// ─── Alertas de vencimento ────────────────────────────────────────────────────

export interface AlertaDevedor {
  id: number;
  nome: string;
  cpfCnpj: string | null;
  valorDivida: string;
  fase: string;
  tipoDivida: string | null;
  dataNotificacao: Date | null;
  fimNotificacao: Date | null;
  diasDesdeNotificacao: number | null;
  diasParaVencimento: number | null;
  tipoAlerta: "vencido" | "vence_hoje" | "vence_em_breve" | "sem_retorno";
  urgencia: "critica" | "alta" | "media";
}

/**
 * Retorna devedores que precisam de atenção:
 * - Notificados com prazo de fim de notificação vencido ou próximo (≤ 7 dias)
 * - Notificados há mais de 30 dias sem mudança de fase (sem retorno)
 * - Parcelamentos com prazo vencido
 */
export async function getAlertas(diasSemRetorno = 30, diasAntecedencia = 7): Promise<AlertaDevedor[]> {
  const db = await getDb();
  if (!db) return [];

  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);

  // Busca devedores nas fases que precisam de acompanhamento
  const candidatos = await db
    .select({
      id: devedores.id,
      nome: devedores.nome,
      cpfCnpj: devedores.cpfCnpj,
      valorDivida: devedores.valorDivida,
      fase: devedores.fase,
      tipoDivida: devedores.tipoDivida,
      dataNotificacao: devedores.dataNotificacao,
      fimNotificacao: devedores.fimNotificacao,
    })
    .from(devedores)
    .where(
      sql`fase IN ('Notificado', 'Refis/Parcelamento', 'Pendente')`
    )
    .orderBy(devedores.dataNotificacao);

  const alertas: AlertaDevedor[] = [];

  for (const d of candidatos) {
    const dataNotif = d.dataNotificacao ? new Date(d.dataNotificacao) : null;
    const fimNotif = d.fimNotificacao ? new Date(d.fimNotificacao) : null;

    let diasDesdeNotificacao: number | null = null;
    let diasParaVencimento: number | null = null;
    let tipoAlerta: AlertaDevedor["tipoAlerta"] | null = null;
    let urgencia: AlertaDevedor["urgencia"] = "media";

    if (dataNotif) {
      diasDesdeNotificacao = Math.floor((hoje.getTime() - dataNotif.getTime()) / (1000 * 60 * 60 * 24));
    }

    if (fimNotif) {
      diasParaVencimento = Math.floor((fimNotif.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));

      if (diasParaVencimento < 0) {
        // Prazo de notificação já venceu
        tipoAlerta = "vencido";
        urgencia = "critica";
      } else if (diasParaVencimento === 0) {
        tipoAlerta = "vence_hoje";
        urgencia = "critica";
      } else if (diasParaVencimento <= diasAntecedencia) {
        tipoAlerta = "vence_em_breve";
        urgencia = diasParaVencimento <= 3 ? "alta" : "media";
      }
    }

    // Se não tem fim de notificação mas está notificado há muito tempo
    if (!tipoAlerta && d.fase === "Notificado" && diasDesdeNotificacao !== null && diasDesdeNotificacao >= diasSemRetorno) {
      tipoAlerta = "sem_retorno";
      urgencia = diasDesdeNotificacao >= diasSemRetorno * 2 ? "alta" : "media";
    }

    // Pendentes há muito tempo sem nenhuma ação
    if (!tipoAlerta && d.fase === "Pendente" && diasDesdeNotificacao !== null && diasDesdeNotificacao >= diasSemRetorno) {
      tipoAlerta = "sem_retorno";
      urgencia = "media";
    }

    if (tipoAlerta) {
      alertas.push({
        id: d.id,
        nome: d.nome,
        cpfCnpj: d.cpfCnpj ?? null,
        valorDivida: String(d.valorDivida),
        fase: d.fase,
        tipoDivida: d.tipoDivida ?? null,
        dataNotificacao: dataNotif,
        fimNotificacao: fimNotif,
        diasDesdeNotificacao,
        diasParaVencimento,
        tipoAlerta,
        urgencia,
      });
    }
  }

  // Ordenar: críticos primeiro, depois por dias para vencimento
  alertas.sort((a, b) => {
    const urgOrder = { critica: 0, alta: 1, media: 2 };
    const diff = urgOrder[a.urgencia] - urgOrder[b.urgencia];
    if (diff !== 0) return diff;
    // Dentro da mesma urgência: vencidos primeiro (diasParaVencimento mais negativo)
    const dA = a.diasParaVencimento ?? 9999;
    const dB = b.diasParaVencimento ?? 9999;
    return dA - dB;
  });

  return alertas;
}

/**
 * Lista todos os devedores com fase=Pago, ordenados por data de pagamento mais recente.
 * Usado na aba Arrecadação para exibir nome, data real de pagamento e valor.
 */
export async function listaPagamentos(filtroAno?: string) {
  const db = await getDb();
  if (!db) return [];

  const conditions = [sql`fase = 'Pago'`];
  if (filtroAno) {
    // Filtra pelo ano da data de pagamento
    conditions.push(sql`YEAR(dataPagamento) = ${parseInt(filtroAno)}`);
  }

  const result = await db
    .select({
      id: devedores.id,
      nome: devedores.nome,
      cpfCnpj: devedores.cpfCnpj,
      anoDivida: devedores.anoDivida,
      tipoDivida: devedores.tipoDivida,
      valorDivida: devedores.valorDivida,
      valorPago: devedores.valorPago,
      dataPagamento: devedores.dataPagamento,
      cadastroMunicipal: devedores.cadastroMunicipal,
    })
    .from(devedores)
    .where(sql`fase = 'Pago'`)
    .orderBy(sql`dataPagamento DESC, id DESC`);

  return result.map((r) => ({
    id: r.id,
    nome: r.nome,
    cpfCnpj: r.cpfCnpj ?? null,
    anoDivida: r.anoDivida ?? null,
    tipoDivida: r.tipoDivida ?? null,
    valorDivida: String(r.valorDivida ?? "0"),
    valorPago: String(r.valorPago ?? r.valorDivida ?? "0"),
    dataPagamento: r.dataPagamento ? r.dataPagamento.toISOString() : null,
    cadastroMunicipal: r.cadastroMunicipal ?? null,
  }));
}

// ─── Mudança de Fase ─────────────────────────────────────────────────────────

/**
 * Muda a fase de um devedor e registra no histórico.
 */
export async function mudarFaseDevedor(
  devedorId: number,
  novaFase: string,
  usuarioId?: number,
  usuarioNome?: string,
  observacao?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Buscar fase atual
  const devedor = await getDevedorById(devedorId);
  if (!devedor) throw new Error("Devedor não encontrado");

  const faseAnterior = devedor.fase;

  // Atualizar fase
  await db.update(devedores).set({
    fase: novaFase as any,
    atualizadoPor: usuarioId ?? null,
    updatedAt: new Date(),
  }).where(eq(devedores.id, devedorId));

  // Registrar no histórico
  await addHistoricoFase({
    devedorId,
    faseAnterior,
    faseNova: novaFase,
    observacao,
    alteradoPor: usuarioId ?? null,
    alteradoPorNome: usuarioNome ?? null,
  });
}

/**
 * Registra um pagamento para um devedor (muda para fase "Pago" e registra valor).
 */
export async function registrarPagamento(
  devedorId: number,
  valorPago: string | number,
  dataPagamento?: Date,
  usuarioId?: number,
  usuarioNome?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const devedor = await getDevedorById(devedorId);
  if (!devedor) throw new Error("Devedor não encontrado");

  const dataPag = dataPagamento || new Date();
  const valorNum = typeof valorPago === "string" ? parseFloat(valorPago) : valorPago;

  // Atualizar devedor: muda para Pago e registra valor
  await db.update(devedores).set({
    fase: "Pago" as any,
    valorPago: String(valorNum),
    dataPagamento: dataPag,
    atualizadoPor: usuarioId ?? null,
    updatedAt: new Date(),
  }).where(eq(devedores.id, devedorId));

  // Registrar no histórico
  await addHistoricoFase({
    devedorId,
    faseAnterior: devedor.fase,
    faseNova: "Pago",
    observacao: `Pagamento registrado: R$ ${valorNum.toFixed(2)} em ${dataPag.toLocaleDateString('pt-BR')}`,
    alteradoPor: usuarioId ?? null,
    alteradoPorNome: usuarioNome ?? null,
  });

  // Enviar email de confirmação de pagamento
  if (devedor.email) {
    await enviarEmailConfirmacaoPagamento(
      devedor.email,
      devedor.nome,
      valorNum,
      devedor.tipoDivida || 'Outras',
      dataPag.toLocaleDateString('pt-BR')
    );
  }
}

/**
 * Registra uma notificação para um devedor.
 */
export async function registrarNotificacao(
  devedorId: number,
  dataNotificacao?: Date,
  fimNotificacao?: Date,
  usuarioId?: number,
  usuarioNome?: string
) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const devedor = await getDevedorById(devedorId);
  if (!devedor) throw new Error("Devedor não encontrado");

  const dataNot = dataNotificacao || new Date();
  const fimNot = fimNotificacao || new Date(dataNot.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 dias

  // Atualizar devedor: muda para Notificado e registra datas
  await db.update(devedores).set({
    fase: "Notificado" as any,
    dataNotificacao: dataNot,
    fimNotificacao: fimNot,
    atualizadoPor: usuarioId ?? null,
    updatedAt: new Date(),
  }).where(eq(devedores.id, devedorId));

  // Registrar no histórico
  await addHistoricoFase({
    devedorId,
    faseAnterior: devedor.fase,
    faseNova: "Notificado",
    observacao: `Notificação registrada em ${dataNot.toLocaleDateString('pt-BR')}, prazo até ${fimNot.toLocaleDateString('pt-BR')}`,
    alteradoPor: usuarioId ?? null,
    alteradoPorNome: usuarioNome ?? null,
  });

  // Enviar email de notificacao
  if (devedor.email) {
    await enviarEmailNotificacao(
      devedor.email,
      devedor.nome,
      parseFloat(devedor.valorDivida),
      devedor.tipoDivida || 'Outras',
      fimNot.toLocaleDateString('pt-BR')
    );
  }
}

/**
 * Envia alertas criticos por email para devedores com prazo vencido.
 */
export async function enviarAlertas() {
  const alertas = await getAlertas();
  const alertasCriticos = alertas.filter(a => a.urgencia === 'critica');

  for (const alerta of alertasCriticos) {
    const devedor = await getDevedorById(alerta.id);
    if (devedor && devedor.email) {
      const diasVencido = Math.abs(alerta.diasParaVencimento || 0);
      await enviarEmailAlertaCritico(
        devedor.email,
        devedor.nome,
        parseFloat(devedor.valorDivida),
        devedor.tipoDivida || 'Outras',
        diasVencido
      );
    }
  }

  return alertasCriticos.length;
}

// --- Log de Auditoria ─────────────────────────────────────────────────────────
export interface InsertAuditoriaData {
  acao: string;
  descricao: string;
  usuarioId?: number | null;
  usuarioNome?: string | null;
  ip?: string | null;
  devedorId?: number | null;
  devedorNome?: string | null;
  dadosExtras?: Record<string, unknown> | null;
}

/**
 * Registra uma entrada no log de auditoria.
 * Falha silenciosamente para não interromper operações principais.
 */
export async function registrarAuditoria(data: InsertAuditoriaData): Promise<void> {
  try {
    const db = await getDb();
    if (!db) return;
    await db.insert(auditoria).values({
      acao: data.acao,
      descricao: data.descricao,
      usuarioId: data.usuarioId ?? null,
      usuarioNome: data.usuarioNome ?? null,
      ip: data.ip ?? null,
      devedorId: data.devedorId ?? null,
      devedorNome: data.devedorNome ?? null,
      dadosExtras: data.dadosExtras ? JSON.stringify(data.dadosExtras) : null,
    });
  } catch (err) {
    console.warn('[Auditoria] Falha ao registrar:', err);
  }
}

/**
 * Lista entradas do log de auditoria com filtros opcionais.
 */
export async function listarAuditoria(opts: {
  page?: number;
  pageSize?: number;
  acao?: string;
  usuarioId?: number;
  devedorId?: number;
  dataInicio?: string;
  dataFim?: string;
  busca?: string;
} = {}) {
  const db = await getDb();
  if (!db) return { items: [], total: 0 };

  const { page = 1, pageSize = 50 } = opts;
  const offset = (page - 1) * pageSize;

  const conditions: ReturnType<typeof sql>[] = [];

  if (opts.acao) {
    conditions.push(sql`acao = ${opts.acao}`);
  }
  if (opts.usuarioId) {
    conditions.push(sql`usuarioId = ${opts.usuarioId}`);
  }
  if (opts.devedorId) {
    conditions.push(sql`devedorId = ${opts.devedorId}`);
  }
  if (opts.dataInicio) {
    conditions.push(sql`createdAt >= ${opts.dataInicio}`);
  }
  if (opts.dataFim) {
    // Adiciona 1 dia para incluir o dia final completo
    conditions.push(sql`createdAt < DATE_ADD(${opts.dataFim}, INTERVAL 1 DAY)`);
  }
  if (opts.busca) {
    const termo = `%${opts.busca}%`;
    conditions.push(sql`(usuarioNome LIKE ${termo} OR devedorNome LIKE ${termo} OR descricao LIKE ${termo})`);
  }

  const whereClause = conditions.length > 0
    ? sql`WHERE ${sql.join(conditions, sql` AND `)}`
    : sql``;

  const countResult = await db.execute(sql`SELECT COUNT(*) as total FROM auditoria ${whereClause}`);
  const items = await db.execute(sql`
    SELECT id, acao, descricao, usuarioId, usuarioNome, ip,
           devedorId, devedorNome, dadosExtras, createdAt
    FROM auditoria
    ${whereClause}
    ORDER BY createdAt DESC
    LIMIT ${pageSize} OFFSET ${offset}
  `);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const total = (countResult as unknown as any[])?.[0]?.[0]?.total ?? 0;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows = (items as unknown as any[])?.[0] ?? [];

  return {
    items: rows.map((r: Record<string, unknown>) => ({
      id: r.id,
      acao: r.acao,
      descricao: r.descricao,
      usuarioId: r.usuarioId ?? null,
      usuarioNome: r.usuarioNome ?? null,
      ip: r.ip ?? null,
      devedorId: r.devedorId ?? null,
      devedorNome: r.devedorNome ?? null,
      dadosExtras: r.dadosExtras ? (() => { try { return JSON.parse(String(r.dadosExtras)); } catch { return null; } })() : null,
      createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    })),
    total: Number(total),
    page,
    pageSize,
    totalPages: Math.ceil(Number(total) / pageSize),
  };
}

