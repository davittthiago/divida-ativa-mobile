import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { COOKIE_NAME } from "../shared/const.js";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";

// ─── Sessão local simples (JWT-like via cookie) ───────────────────────────────
// Usamos um cookie simples com o ID do usuário local codificado em base64.
// Para produção real, usar JWT assinado — mas para uso interno de equipe, isso é suficiente.

const LOCAL_SESSION_COOKIE = "divida_local_session";

function encodeLocalSession(userId: number, username: string): string {
  return Buffer.from(JSON.stringify({ userId, username, ts: Date.now() })).toString("base64");
}

function decodeLocalSession(token: string): { userId: number; username: string } | null {
  try {
    const data = JSON.parse(Buffer.from(token, "base64").toString("utf-8"));
    if (!data.userId || !data.username) return null;
    return data;
  } catch {
    return null;
  }
}

// ─── Helper para obter IP do request ────────────────────────────────────────
function getIp(req: { ip?: string; headers?: Record<string, string | string[] | undefined> }): string {
  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) return Array.isArray(forwarded) ? forwarded[0] : forwarded.split(',')[0].trim();
  return req.ip ?? 'desconhecido';
}

// ─── Routers ──────────────────────────────────────────────────────────────────

export const appRouter = router({
  system: systemRouter,

  // Auth Manus OAuth (mantido para compatibilidade)
  auth: router({
    me: publicProcedure.query((opts) => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  // ─── Autenticação local ────────────────────────────────────────────────────
  localAuth: router({
    /**
     * Login com usuário e senha locais.
     * Cria automaticamente o primeiro usuário admin se não existir nenhum.
     */
    login: publicProcedure
      .input(z.object({ username: z.string().min(1), password: z.string().min(1) }))
      .mutation(async ({ ctx, input }) => {
         const user = await db.authenticateLocalUser(input.username, input.password);
        if (!user) {
          // Registra tentativa de login falha
          db.registrarAuditoria({ acao: 'login_falha', descricao: `Tentativa de login falha para usuário "${input.username}"`, ip: getIp(ctx.req) }).catch(() => {});
          throw new TRPCError({ code: "UNAUTHORIZED", message: "Usuário ou senha incorretos" });
        }
        const token = encodeLocalSession(user.id, user.username);
        const cookieValue = `${LOCAL_SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
        console.log('[LOGIN] Setting cookie:', cookieValue);
        ctx.res.setHeader("Set-Cookie", cookieValue);
        console.log('[LOGIN] Headers after setHeader:', ctx.res.getHeaders());
        // Também tenta usar res.cookie como fallback
        ctx.res.cookie(LOCAL_SESSION_COOKIE, token, {
          httpOnly: true,
          sameSite: "lax",
          maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
          secure: process.env.NODE_ENV === "production",
        });
        // Registra login bem-sucedido
        console.log('[LOGIN] Login successful for user:', user.username);
        db.registrarAuditoria({ acao: 'login', descricao: `Usuário "${user.displayName ?? user.username}" fez login`, usuarioId: user.id, usuarioNome: user.displayName ?? user.username, ip: getIp(ctx.req) }).catch(() => {});
        return {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          role: user.role,
        };;
      }),

    /**
     * Verifica se há sessão local ativa.
     */
    me: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
      if (!token) return null;
      const session = decodeLocalSession(token);
      if (!session) return null;
      const user = await db.getLocalUserById(session.userId);
      if (!user || !user.ativo) return null;
      return { id: user.id, username: user.username, displayName: user.displayName, role: user.role };
    }),

    /**
     * Logout local.
     */
    logout: publicProcedure.mutation(({ ctx }) => {
      ctx.res.clearCookie(LOCAL_SESSION_COOKIE);
      return { success: true };
    }),

    /**
     * Verifica se há usuários cadastrados (para detectar primeiro acesso).
     */
    hasUsers: publicProcedure.query(async () => {
      const users = await db.listLocalUsers();
      return { hasUsers: users.length > 0 };
    }),

    /**
     * Altera a senha do usuário logado.
     * Requer a senha atual para validação.
     */
    changePassword: publicProcedure
      .input(z.object({
        senhaAtual: z.string().min(1),
        novaSenha: z.string().min(6),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sessão expirada. Faça login novamente." });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED", message: "Sessão inválida." });

        // Valida a senha atual
        const user = await db.authenticateLocalUser(session.username, input.senhaAtual);
        if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "Senha atual incorreta." });

        // Atualiza a senha
        await db.updateLocalUser(user.id, { password: input.novaSenha });
        return { success: true };
      }),

    /**
     * Inicializa o sistema criando o primeiro usuário admin.
     * Só funciona se não existir nenhum usuário cadastrado.
     */
    setup: publicProcedure
      .input(z.object({ username: z.string().min(3).max(32), password: z.string().min(6), displayName: z.string().optional() }))
      .mutation(async ({ input }) => {
        const existing = await db.listLocalUsers();
        if (existing.length > 0) {
          throw new TRPCError({ code: "FORBIDDEN", message: "Sistema já configurado. Use um admin para criar novos usuários." });
        }
        await db.createLocalUser({ ...input, role: "admin" });
        return { success: true };
      }),
  }),

  // ─── Gestão de usuários (apenas admin) ────────────────────────────────────
  usuarios: router({
    list: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
      const session = decodeLocalSession(token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
      const me = await db.getLocalUserById(session.userId);
      if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
      return db.listLocalUsers();
    }),

    create: publicProcedure
      .input(z.object({ username: z.string().min(3).max(32), password: z.string().min(6), displayName: z.string().optional(), role: z.enum(["admin", "editor", "viewer"]).default("editor") }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await db.createLocalUser(input);
        db.registrarAuditoria({ acao: 'criar_usuario', descricao: `Usuário "${input.displayName ?? input.username}" criado com perfil ${input.role}`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return { success: true };
      }),
    update: publicProcedure
      .input(z.object({ id: z.number(), username: z.string().min(3).max(32).optional(), displayName: z.string().optional(), role: z.enum(["admin", "editor", "viewer"]).optional(), ativo: z.boolean().optional(), password: z.string().min(6).optional() }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const { id, ...data } = input;
        await db.updateLocalUser(id, data);
        db.registrarAuditoria({ acao: 'editar_usuario', descricao: `Usuário ID ${id} editado`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return { success: true };
      }),
    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await db.deleteLocalUser(input.id);
        db.registrarAuditoria({ acao: 'excluir_usuario', descricao: `Usuário ID ${input.id} excluído`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return { success: true };
      }),
    resetPassword: publicProcedure
      .input(z.object({
        id: z.number(),
        newPassword: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        // Não permite redefinir a própria senha por aqui (use o perfil)
        if (input.id === me.id) throw new TRPCError({ code: "BAD_REQUEST", message: "Use a tela de Perfil para alterar sua própria senha" });
        await db.updateLocalUser(input.id, { password: input.newPassword });
        db.registrarAuditoria({ acao: 'redefinir_senha', descricao: `Senha do usuário ID ${input.id} redefinida pelo admin`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return { success: true };
      }),
  }),

  // ─── Devedores ─────────────────────────────────────────────────────────────
  devedores: router({
    list: publicProcedure
      .input(z.object({
        fase: z.string().optional(),
        search: z.string().optional(),
        busca: z.string().optional(),
        tipo: z.string().optional(),
        anoReferencia: z.string().optional(),
        page: z.number().default(1),
        pageSize: z.number().default(50),
      }).optional())
      .query(async ({ ctx, input }) => {
        console.error('[ROUTER devedores.list] input:', JSON.stringify(input));
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        // Aceitar tanto 'search' quanto 'busca'
        const normalizedInput = input ? { ...input, search: input.search || input.busca } : undefined;
        console.error('[ROUTER devedores.list] normalizedInput:', JSON.stringify(normalizedInput));
        console.error('[ROUTER devedores.list] normalizedInput.fase:', normalizedInput?.fase);
        const result = await db.listDevedores(normalizedInput);
        console.error('[ROUTER devedores.list] result.items.length:', result.items.length);
        return result;
      }),

    get: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.getDevedorById(input.id);
      }),

    // Alias para compatibilidade com o frontend
    getById: publicProcedure
      .input(z.object({ id: z.number() }))
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.getDevedorById(input.id);
      }),

    dashboard: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
      const session = decodeLocalSession(token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
      return db.getDashboardStats();
    }),

    create: publicProcedure
      .input(z.object({
        nome: z.string().min(1),
        cpfCnpj: z.string().optional(),
        telefone: z.string().optional(),
        cadastroMunicipal: z.string().optional(),
        anoDivida: z.string().optional(),
        valorDivida: z.string().default("0"),
        parcelamento: z.string().optional(),
        refis2025: z.string().optional(),
        fase: z.enum(["Pendente", "Notificado", "Refis/Parcelamento", "Pago", "Jurídico", "Protestado"]).default("Pendente"),
        tipoDivida: z.string().optional(),
        juros: z.string().optional().default("0"),
        multas: z.string().optional().default("0"),
        correcao: z.string().optional().default("0"),
        valorPago: z.string().optional(),
        dataNotificacao: z.string().optional(),
        fimNotificacao: z.string().optional(),
        dataPagamento: z.string().optional(),
        dataEnvioCartorio: z.string().optional(),
        dataPagamentoCartorio: z.string().optional(),
        observacoes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role === "viewer") throw new TRPCError({ code: "FORBIDDEN" });

        const id = await db.createDevedor({
          ...input,
          valorDivida: input.valorDivida,
          juros: input.juros ?? "0",
          multas: input.multas ?? "0",
          correcao: input.correcao ?? "0",
          valorPago: input.valorPago ?? "0",
          dataNotificacao: input.dataNotificacao ? new Date(input.dataNotificacao) : undefined,
          fimNotificacao: input.fimNotificacao ? new Date(input.fimNotificacao) : undefined,
          dataPagamento: input.dataPagamento ? new Date(input.dataPagamento) : undefined,
          dataEnvioCartorio: input.dataEnvioCartorio ? new Date(input.dataEnvioCartorio) : undefined,
          dataPagamentoCartorio: input.dataPagamentoCartorio ? new Date(input.dataPagamentoCartorio) : undefined,
          criadoPor: me.id,
          importado: false,
        });

        await db.addHistoricoFase({ devedorId: id, faseAnterior: null, faseNova: input.fase, observacao: "Cadastro inicial", alteradoPor: me.id, alteradoPorNome: me.displayName ?? me.username });
        return { id };
      }),

    update: publicProcedure
      .input(z.object({
        id: z.number(),
        nome: z.string().min(1).optional(),
        cpfCnpj: z.string().optional(),
        telefone: z.string().optional(),
        cadastroMunicipal: z.string().optional(),
        anoDivida: z.string().optional(),
        valorDivida: z.string().optional(),
        parcelamento: z.string().optional(),
        refis2025: z.string().optional(),
        fase: z.enum(["Pendente", "Notificado", "Refis/Parcelamento", "Pago", "Jurídico", "Protestado"]).optional(),
        tipoDivida: z.enum(["IPTU", "Taxa de Lixo", "Horas Máquinas", "ISS", "Outras"]).nullable().optional(),
        juros: z.string().optional(),
        multas: z.string().optional(),
        correcao: z.string().optional(),
        valorPago: z.string().nullable().optional(),
        dataNotificacao: z.string().nullable().optional(),
        fimNotificacao: z.string().nullable().optional(),
        dataPagamento: z.string().nullable().optional(),
        dataEnvioCartorio: z.string().nullable().optional(),
        dataPagamentoCartorio: z.string().nullable().optional(),
        observacoes: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role === "viewer") throw new TRPCError({ code: "FORBIDDEN" });

        const { id, ...data } = input;
        const updateData: Record<string, unknown> = { ...data, atualizadoPor: me.id };

        // Converter strings de data para Date ou null
        for (const field of ["dataNotificacao", "fimNotificacao", "dataPagamento", "dataEnvioCartorio", "dataPagamentoCartorio"] as const) {
          if (field in data) {
            updateData[field] = data[field] ? new Date(data[field]!) : null;
          }
        }

        // Registrar mudança de fase no histórico
        if (data.fase) {
          const current = await db.getDevedorById(id);
          if (current && current.fase !== data.fase) {
            await db.addHistoricoFase({ devedorId: id, faseAnterior: current.fase, faseNova: data.fase, observacao: data.observacoes, alteradoPor: me.id, alteradoPorNome: me.displayName ?? me.username });
          }
        }

        await db.updateDevedor(id, updateData as Parameters<typeof db.updateDevedor>[1]);
        return { success: true };
      }),

    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const devedorParaExcluir = await db.getDevedorById(input.id).catch(() => null);
        await db.deleteDevedor(input.id, me.id, me.displayName ?? me.username);
        db.registrarAuditoria({ acao: 'excluir_devedor', descricao: `Devedor "${devedorParaExcluir?.nome ?? input.id}" movido para lixeira`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req), devedorId: input.id, devedorNome: devedorParaExcluir?.nome ?? null }).catch(() => {});
        return { success: true };
      }),

    bulkImport: publicProcedure
      .input(z.array(z.object({
        nome: z.string(),
        cpfCnpj: z.string().optional(),
        telefone: z.string().optional(),
        cadastroMunicipal: z.string().optional(),
        anoDivida: z.string().optional(),
        valorDivida: z.string().default("0"),
        parcelamento: z.string().optional(),
        refis2025: z.string().optional(),
        fase: z.enum(["Pendente", "Notificado", "Refis/Parcelamento", "Pago", "Jurídico", "Protestado"]).default("Pendente"),
        tipoDivida: z.string().optional(),
        dataNotificacao: z.string().optional(),
        fimNotificacao: z.string().optional(),
        dataPagamento: z.string().optional(),
        dataEnvioCartorio: z.string().optional(),
        dataPagamentoCartorio: z.string().optional(),
      })))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role === "viewer") throw new TRPCError({ code: "FORBIDDEN" });

        const items = input.map((item) => ({
          ...item,
          valorDivida: item.valorDivida,
          dataNotificacao: item.dataNotificacao ? new Date(item.dataNotificacao) : undefined,
          fimNotificacao: item.fimNotificacao ? new Date(item.fimNotificacao) : undefined,
          dataPagamento: item.dataPagamento ? new Date(item.dataPagamento) : undefined,
          dataEnvioCartorio: item.dataEnvioCartorio ? new Date(item.dataEnvioCartorio) : undefined,
          dataPagamentoCartorio: item.dataPagamentoCartorio ? new Date(item.dataPagamentoCartorio) : undefined,
          criadoPor: me.id,
          importado: true,
        }));

        const count = await db.bulkImportDevedores(items);
        return { inserted: count };
      }),

    /**
     * Importação inteligente: não duplica credores existentes (por CPF/CNPJ ou nome),
     * preserva fase e histórico, apenas acrescenta novos.
     */
    mudarFase: publicProcedure
      .input(z.object({
        id: z.number(),
        fase: z.enum(["Pendente", "Notificado", "Refis/Parcelamento", "Pago", "Jurídico", "Protestado"]),
        observacao: z.string().optional(),
        dataEvento: z.string().optional(),
        dataPagamento: z.string().nullable().optional(),
        valorPago: z.number().nullable().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role === "viewer") throw new TRPCError({ code: "FORBIDDEN" });
        const devedor = await db.getDevedorById(input.id);
        if (!devedor) throw new TRPCError({ code: "NOT_FOUND" });
        const faseAnterior = devedor.fase;
        // Update fase and relevant date fields
        const updateData: Record<string, unknown> = { fase: input.fase };
        if (input.dataEvento) {
          if (input.fase === "Notificado") updateData.dataNotificacao = new Date(input.dataEvento);
          if (input.fase === "Pago") updateData.dataPagamento = new Date(input.dataEvento);
          if (input.fase === "Protestado") updateData.dataEnvioCartorio = new Date(input.dataEvento);
        } else if (input.fase === "Pago" && !devedor.dataPagamento) {
          // Se não informou data, usa hoje
          updateData.dataPagamento = new Date();
        }
        // Ao marcar como Pago, usar valorPago informado pelo usuário ou valorDivida como fallback
        if (input.fase === "Pago") {
          if (input.valorPago != null && input.valorPago > 0) {
            updateData.valorPago = String(input.valorPago.toFixed(2));
          } else {
            // Fallback: usar valorDivida se valorPago não foi informado
            const valorPagoAtual = parseFloat(String(devedor.valorPago ?? "0"));
            if (valorPagoAtual === 0) {
              updateData.valorPago = devedor.valorDivida;
            }
          }
        }
        await db.updateDevedor(input.id, updateData);
        await db.addHistoricoFase({ devedorId: input.id, faseAnterior, faseNova: input.fase, observacao: input.observacao ?? `Fase alterada para ${input.fase}`, alteradoPor: me.id, alteradoPorNome: me.displayName ?? me.username });
        db.registrarAuditoria({ acao: 'mudar_fase', descricao: `Devedor "${devedor.nome}" alterado de ${faseAnterior} para ${input.fase}`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req), devedorId: input.id, devedorNome: devedor.nome }).catch(() => {});
        return { success: true };
      }),

    smartImport: publicProcedure
      .input(z.array(z.object({
        nome: z.string(),
        cpfCnpj: z.string().optional(),
        cadastroMunicipal: z.string().optional(),
        anoDivida: z.string().optional(),
        valorDivida: z.string().default("0"),
        parcelamento: z.string().optional(),
        refis2025: z.string().optional(),
        tipoDivida: z.string().optional(),
      })))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role === "viewer") throw new TRPCError({ code: "FORBIDDEN" });

        return db.smartImportDevedores(input, me.id);
      }),

    /**
     * Arrecadação por ano: total de pessoas pagas e valor arrecadado por ano de dívida.
     */
    arrecadacaoPorAno: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
      const session = decodeLocalSession(token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
      return db.getArrecadacaoPorAno();
    }),

    /**
     * Arrecadação por tipo de dívida.
     */
    arrecadacaoPorTipo: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
      const session = decodeLocalSession(token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
      return db.getArrecadacaoPorTipo();
    }),

    /**
     * Lista todos os devedores pagos com data de pagamento real.
     * Usado na aba Arrecadação para exibir nome + data + valor.
     */
    listaPagamentos: publicProcedure
      .input(z.object({ filtroAno: z.string().optional() }).nullish())
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.listaPagamentos(input?.filtroAno ?? undefined);
      }),

    /**
     * Alertas de vencimento: devedores que precisam de atenção imediata.
     * Retorna notificados com prazo vencido/próximo e sem retorno há muito tempo.
     */
    alertas: publicProcedure
      .input(z.object({
        diasSemRetorno: z.number().min(1).max(365).default(30),
        diasAntecedencia: z.number().min(1).max(60).default(7),
      }).nullish())
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.getAlertas(input?.diasSemRetorno ?? 30, input?.diasAntecedencia ?? 7);
      }),
  }),

  //   // ─── Histórico ────────────────────────────────────────────────────────
  historico: router({
    byDevedor: publicProcedure
      .input(z.object({ devedorId: z.number() }))
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.getHistoricoByDevedor(input.devedorId);
      }),
  }),

  // ─── Lixeira ─────────────────────────────────────────────────────────
  lixeira: router({
    list: publicProcedure.query(async ({ ctx }) => {
      const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
      if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
      const session = decodeLocalSession(token);
      if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
      return db.getLixeira();
    }),

    restaurar: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        await db.restaurarDevedor(input.id);
        return { success: true };
      }),

    excluirDefinitivo: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        await db.excluirDefinitivo(input.id);
        return { success: true };
      }),

    esvaziar: publicProcedure
      .mutation(async ({ ctx }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const count = await db.esvaziarLixeira();
        db.registrarAuditoria({ acao: 'esvaziar_lixeira', descricao: `Lixeira esvaziada (${count} registros excluídos permanentemente)`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return { success: true, count };
      }),
  }),

  // ─── Tipos de Dívida ────────────────────────────────────────────────────────────
  tiposDivida: router({
    list: publicProcedure
      .query(async ({ ctx }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.listarTiposDivida();
      }),

    create: publicProcedure
      .input(z.object({
        nome: z.string().min(1),
        descricao: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me) throw new TRPCError({ code: "FORBIDDEN" });
        const result = await db.criarTipoDivida(input.nome, input.descricao || '');
        db.registrarAuditoria({ acao: 'criar_tipo_divida', descricao: `Tipo de dívida criado: ${input.nome}`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return result;
      }),

    update: publicProcedure
      .input(z.object({
        id: z.number(),
        nome: z.string().min(1).optional(),
        descricao: z.string().optional(),
      }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me) throw new TRPCError({ code: "FORBIDDEN" });
        const result = await db.atualizarTipoDivida(input.id, input.nome, input.descricao);
        db.registrarAuditoria({ acao: 'atualizar_tipo_divida', descricao: `Tipo de dívida atualizado: ${input.nome}`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return result;
      }),

    delete: publicProcedure
      .input(z.object({ id: z.number() }))
      .mutation(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        const result = await db.deletarTipoDivida(input.id);
        db.registrarAuditoria({ acao: 'deletar_tipo_divida', descricao: `Tipo de dívida deletado: ID ${input.id}`, usuarioId: me.id, usuarioNome: me.displayName ?? me.username, ip: getIp(ctx.req) }).catch(() => {});
        return result;
      }),
  }),

  // ─── Relatórios ───────────────────────────────────────────────────────────────
  relatorios: router({
    arrecadacaoPorUsuario: publicProcedure
      .query(async ({ ctx }) => {
        // Aceita ambos os tipos de autenticação: local e Manus OAuth
        const localToken = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        const hasLocalSession = localToken && decodeLocalSession(localToken);
        const hasMausSession = ctx.user?.id;
        
        if (!hasLocalSession && !hasMausSession) {
          throw new TRPCError({ code: "UNAUTHORIZED" });
        }
        
        return db.arrecadacaoPorUsuario();
      }),
  }),

  // ─── Log de Auditoria ─────────────────────────────────────────────────────────
  auditoria: router({
    list: publicProcedure
      .input(z.object({
        page: z.number().min(1).default(1),
        pageSize: z.number().min(1).max(200).default(50),
        acao: z.string().optional(),
        usuarioId: z.number().optional(),
        devedorId: z.number().optional(),
        dataInicio: z.string().optional(),
        dataFim: z.string().optional(),
        busca: z.string().optional(),
      }).optional())
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        const me = await db.getLocalUserById(session.userId);
        if (!me || me.role !== "admin") throw new TRPCError({ code: "FORBIDDEN" });
        return db.listarAuditoria(input ?? {});
      }),
  }),

  arrecadacao: router({
    listaPagamentos: publicProcedure
      .input(z.object({ filtroAno: z.string().optional() }).nullish())
      .query(async ({ ctx, input }) => {
        const token = ctx.req.cookies?.[LOCAL_SESSION_COOKIE];
        if (!token) throw new TRPCError({ code: "UNAUTHORIZED" });
        const session = decodeLocalSession(token);
        if (!session) throw new TRPCError({ code: "UNAUTHORIZED" });
        return db.listaPagamentos(input?.filtroAno ?? undefined);
      }),
  }),
});

export type AppRouter = typeof appRouter;
