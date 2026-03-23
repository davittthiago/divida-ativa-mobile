import { z } from "zod";
import { publicProcedure, router } from "./_core/trpc";
import { getDb } from "./db";
import { users } from "../drizzle/schema";
import { eq, or } from "drizzle-orm";
import { getSessionCookieOptions } from "./_core/cookies";
import crypto from "crypto";

const COOKIE_NAME = "LOCAL_SESSION_COOKIE";

// Hash de senha simples (não use em produção!)
function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export const localAuthRouter = router({
  // Verificar se há usuários cadastrados
  hasUsers: publicProcedure.query(async () => {
    const db = await getDb();
    if (!db) return false;
    const result = await db.select().from(users).limit(1);
    return result.length > 0;
  }),

  // Login com usuário e senha
  login: publicProcedure
    .input(
      z.object({
        username: z.string(),
        password: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      // Procurar usuário por name ou email
      const result = await db
        .select()
        .from(users)
        .where(
          or(
            eq(users.name, input.username),
            eq(users.email, input.username)
          )
        )
        .limit(1);

      const user = result.length > 0 ? result[0] : null;

      if (!user) {
        throw new Error("Usuário ou senha inválidos");
      }

      // Verificar senha (armazenada como hash no campo openId para autenticação local)
      const passwordHash = hashPassword(input.password);
      if (user.openId !== passwordHash) {
        throw new Error("Usuário ou senha inválidos");
      }

      // Criar sessão
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, user.id.toString(), {
        ...cookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
      });

      return {
        success: true,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      };
    }),

  // Setup inicial (criar primeiro usuário)
  setup: publicProcedure
    .input(
      z.object({
        username: z.string(),
        password: z.string(),
        name: z.string().optional(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      // Verificar se há usuários
      const existingUsers = await db.select().from(users).limit(1);
      if (existingUsers.length > 0) {
        throw new Error("Usuários já foram configurados");
      }

      const passwordHash = hashPassword(input.password);

      // Criar usuário
      await db.insert(users).values({
        openId: passwordHash,
        name: input.name || input.username,
        email: input.username,
        loginMethod: "local",
        role: "admin",
      });

      // Obter o usuário criado
      const newUserResult = await db
        .select()
        .from(users)
        .where(eq(users.email, input.username))
        .limit(1);

      const newUser = newUserResult.length > 0 ? newUserResult[0] : null;

      if (!newUser) {
        throw new Error("Failed to create user");
      }

      // Criar sessão
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.cookie(COOKIE_NAME, newUser.id.toString(), {
        ...cookieOptions,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      return {
        success: true,
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
        },
      };
    }),

  // Logout
  logout: publicProcedure.mutation(({ ctx }) => {
    const cookieOptions = getSessionCookieOptions(ctx.req);
    ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
    return { success: true };
  }),

  // Obter usuário atual
  me: publicProcedure.query(async ({ ctx }) => {
    const db = await getDb();
    if (!db) return null;

    const sessionId = ctx.req.cookies[COOKIE_NAME];
    if (!sessionId) {
      return null;
    }

    const result = await db
      .select()
      .from(users)
      .where(eq(users.id, parseInt(sessionId)))
      .limit(1);
    const user = result.length > 0 ? result[0] : null;

    if (!user) {
      return null;
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }),

  // Alterar senha
  changePassword: publicProcedure
    .input(
      z.object({
        senhaAtual: z.string(),
        novaSenha: z.string(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const db = await getDb();
      if (!db) throw new Error("Database not available");

      const sessionId = ctx.req.cookies[COOKIE_NAME];
      if (!sessionId) {
        throw new Error("Não autenticado");
      }

      const result = await db
        .select()
        .from(users)
        .where(eq(users.id, parseInt(sessionId)))
        .limit(1);
      const user = result.length > 0 ? result[0] : null;

      if (!user) {
        throw new Error("Usuário não encontrado");
      }

      // Verificar senha atual
      const currentPasswordHash = hashPassword(input.senhaAtual);
      if (user.openId !== currentPasswordHash) {
        throw new Error("Senha atual inválida");
      }

      // Atualizar senha
      const newPasswordHash = hashPassword(input.novaSenha);
      await db
        .update(users)
        .set({ openId: newPasswordHash })
        .where(eq(users.id, user.id));

      return { success: true };
    }),
});

export { COOKIE_NAME };
