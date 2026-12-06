import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentSession } from "@/lib/auth";
import { getStoreSettings } from "@/lib/queries";
import { settingsUpdateSchema } from "@/lib/validation";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  return NextResponse.json({ settings: await getStoreSettings() });
}

export async function PUT(request: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "OWNER") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = settingsUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Pengaturan tidak valid" },
        { status: 400 }
      );
    }

    const { navigationConfig, ...settingsData } = parsed.data;
    const settings = await prisma.storeSettings.upsert({
      where: { id: "default" },
      update: {
        ...settingsData,
        navigationConfig: JSON.stringify(navigationConfig),
      },
      create: {
        id: "default",
        ...settingsData,
        navigationConfig: JSON.stringify(navigationConfig),
      },
    });

    return NextResponse.json({ settings: await getStoreSettings() });
  } catch (error) {
    console.error("Update settings error:", error);
    return NextResponse.json(
      { error: "Gagal menyimpan pengaturan" },
      { status: 500 }
    );
  }
}
