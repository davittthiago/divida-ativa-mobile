import { publicProcedure, router } from "./_core/trpc";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { createHash } from "crypto";

function hashPassword(password: string): string {
  return createHash("sha256").update(password).digest("hex");
}

export const localAuthRouter = router({
  hasUsers: publicProcedure.query(async () => {
    return { hasUsers: true };
  }),

  login: publicProcedure
    .input(z.object({ username: z.string(), password: z.string() }))
    .mutation(async ({ input }) => {
      // Validação simples para admin/admin123
      if (input.username === "admin" && input.password === "admin123") {
        return {
          success: true,
          user: {
            id: 1,
            username: "admin",
            displayName: "Administrador",
            role: "admin",
          },
        };
      }

      throw new TRPCError({ code: "UNAUTHORIZED", message: "Usuário ou senha inválidos" });
    }),

  setup: publicProcedure
    .input(z.object({ username: z.string(), password: z.string(), displayName: z.string() }))
    .mutation(async ({ input }) => {
      return { success: true };
    }),

  logout: publicProcedure.mutation(() => {
    return { success: true };
  }),

  me: publicProcedure.query(async ({ ctx }) => {
    return null;
  }),

  changePassword: publicProcedure
    .input(z.object({ username: z.string(), oldPassword: z.string(), newPassword: z.string() }))
    .mutation(async ({ input }) => {
      return { success: true };
    }),
});
