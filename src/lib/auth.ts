import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { User, type UserRole } from "@/models/User";

class RateLimitError extends CredentialsSignin {
  code = "rate_limit";
}

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      name: string;
      email: string;
      orgId: string;
      role: UserRole;
      sessionVersion: number;
    };
  }

  interface User {
    id: string;
    name: string;
    email: string;
    orgId: string;
    role: UserRole;
    sessionVersion: number;
  }
}

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.toLowerCase();
        const ip = request ? getClientIp(request) : "unknown";
        const rl = await checkRateLimit(`login:${email}:${ip}`, 10, 60_000);
        if (!rl.allowed) {
          throw new RateLimitError();
        }

        await connectDB();
        const user = await User.findOne({
          email,
          isActive: true,
        })
          .setOptions({ allowCrossTenant: true })
          .select("+passwordHash");

        if (!user) return null;

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          orgId: user.orgId.toString(),
          role: user.role,
          sessionVersion: user.sessionVersion ?? 0,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.orgId = user.orgId;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion ?? 0;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.userId || "");
        session.user.orgId = String(token.orgId || "");
        session.user.role = (token.role as UserRole) || "agent";
        session.user.sessionVersion = Number(token.sessionVersion ?? 0);
      }
      return session;
    },
  },
});
