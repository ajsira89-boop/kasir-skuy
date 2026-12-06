import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import type { UserRole, UserSession } from "@/types/pos";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Data login tidak valid" },
        { status: 400 }
      );
    }

    const { username, password, role } = parsed.data;
    const user = await prisma.user.findUnique({
      where: { username: username.toLowerCase() },
    });

    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Username atau kata sandi salah" },
        { status: 401 }
      );
    }

    if (role && user.role !== role) {
      return NextResponse.json(
        {
          error: `Akun "${user.username}" terdaftar sebagai ${
            user.role === "OWNER" ? "Owner" : "Kasir"
          }, bukan ${role === "OWNER" ? "Owner" : "Kasir"}.`,
        },
        { status: 403 }
      );
    }

    const sessionUser: UserSession = {
      id: user.id,
      username: user.username,
      name: user.name,
      initials: user.initials,
      role: user.role as UserRole,
      shiftStart: user.shiftStart,
    };

    const token = signSessionToken(sessionUser);
    const response = NextResponse.json({ user: sessionUser });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return response;
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses login" },
      { status: 500 }
    );
  }
}
