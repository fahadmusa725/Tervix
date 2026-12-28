import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { Organization } from "@/models/Organization";
import { PlatformAdmin } from "@/models/PlatformAdmin";
import { User, type UserRole } from "@/models/User";

class RateLimitError extends CredentialsSignin {
  code = "rate_limit";
}

class AgencyDeactivatedError extends CredentialsSignin {
  code = "agency_deactivated";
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
      orgId?: string;
      role?: UserRole;
      kind: "agency" | "platform";
      sessionVersion: number;
    };
  }

  interface User {
    id: string;
    name: string;
    email: string;
    orgId?: string;
    role?: UserRole;
    kind: "agency" | "platform";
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
      id: "credentials",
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

        const org = await Organization.findById(user.orgId)
          .select("isActive")
          .lean();
        if (!org || org.isActive === false) {
          throw new AgencyDeactivatedError();
        }

        return {
          id: user._id.toString(),
          name: user.name,
          email: user.email,
          orgId: user.orgId.toString(),
          role: user.role,
          kind: "agency",
          sessionVersion: user.sessionVersion ?? 0,
        };
      },
    }),
    Credentials({
      id: "platform-credentials",
      name: "Platform Credentials",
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
        const admin = await PlatformAdmin.findOne({ email }).select("+passwordHash");
        if (!admin) return null;

        const valid = await bcrypt.compare(parsed.data.password, admin.passwordHash);
        if (!valid) return null;

        return {
          id: admin._id.toString(),
          name: admin.name,
          email: admin.email,
          kind: "platform",
          sessionVersion: admin.sessionVersion ?? 0,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.kind = user.kind;
        token.orgId = user.orgId;
        token.role = user.role;
        token.sessionVersion = user.sessionVersion ?? 0;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.userId || "");
        session.user.kind = token.kind === "platform" ? "platform" : "agency";
        session.user.orgId = token.orgId ? String(token.orgId) : undefined;
        session.user.role = token.role ? (token.role as UserRole) : undefined;
        session.user.sessionVersion = Number(token.sessionVersion ?? 0);
      }
      return session;
    },
  },
});
