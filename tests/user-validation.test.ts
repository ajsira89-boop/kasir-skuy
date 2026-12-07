import { describe, expect, it } from "vitest";
import { userCreateSchema } from "../src/lib/validation";

describe("userCreateSchema", () => {
  it("normalizes the new account email and username", () => {
    const result = userCreateSchema.safeParse({
      name: "Kasir Baru",
      email: "KASIR@EXAMPLE.COM",
      username: "Kasir.Baru",
      password: "password-kuat",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.email).toBe("kasir@example.com");
      expect(result.data.username).toBe("kasir.baru");
    }
  });

  it("rejects invalid email, username characters, and short passwords", () => {
    const result = userCreateSchema.safeParse({
      name: "Kasir Baru",
      email: "bukan-email",
      username: "kasir baru",
      password: "123",
    });

    expect(result.success).toBe(false);
  });
});
