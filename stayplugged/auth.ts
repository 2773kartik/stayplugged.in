import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

import { prisma, type Role } from "@stayplugged/database";
import { clientIp } from "@/lib/client-ip";
import { takeAttempt } from "@/lib/rate-limit";

const MINUTE = 60_000;

// Compared against when the email is unknown, so response time does not reveal which emails exist.
const DUMMY_HASH = "$2b$12$LdTekS3w9MbwT0sjwc1jqO4JygxNv0bzucZHr/rRuiVGnJDS7NgzG";

export class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,

  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  },

  pages: {
    signIn: "/login",
  },

  providers: [
    Credentials({
      name: "Credentials",

      credentials: {
        email: {
          label: "Email",
          type: "email",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },

      // Limited here, not in the login action, because /api/auth/callback/credentials also reaches this.
      async authorize(credentials, request) {
        if (
          !credentials?.email ||
          !credentials?.password ||
          typeof credentials.email !== "string" ||
          typeof credentials.password !== "string"
        ) {
          return null;
        }

        const email = credentials.email.toLowerCase();
        const attempt = await takeAttempt([
          // One person guessing.
          { key: `login:${email}:${clientIp(request.headers)}`, max: 5, windowMs: 15 * MINUTE },
          // Many addresses guessing the same account. Higher, so it is harder to lock someone else out.
          { key: `login:${email}`, max: 30, windowMs: 15 * MINUTE },
        ]);
        if (!attempt) {
          console.warn("Login blocked: too many attempts");
          throw new TooManyAttempts();
        }

        const user = await prisma.user.findUnique({ where: { email } });
        const validPassword = await bcrypt.compare(
          credentials.password,
          user?.passwordHash ?? DUMMY_HASH
        );

        if (!user || !validPassword) return null;

        await attempt.succeeded();

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        if (token.role) session.user.role = token.role as Role;
      }

      return session;
    },
  },
});