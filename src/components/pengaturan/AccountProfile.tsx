import type { UserSession } from "@/types/pos";

export function AccountProfile({ user }: { user: UserSession }) {
  return (
    <div className="flex w-full flex-col gap-[20px] p-[20px] lg:p-[28px]">
      <div>
        <h1 className="text-[26px] font-bold leading-tight text-[#1c2738]">
          Akun saya
        </h1>
        <p className="mt-[5px] text-[13px] text-[#768192]">
          Informasi login akun kasir.
        </p>
      </div>

      <section className="flex max-w-[680px] flex-col gap-[18px] rounded-[14px] border border-[#e7ebf1] bg-white p-[22px]">
        <div className="flex flex-col gap-[6px]">
          <h2 className="text-[17px] font-semibold text-[#1c2738]">
            Informasi akun
          </h2>
          <p className="text-[12px] text-[#768192]">
            Email akun hanya dapat dilihat oleh Owner.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-2">
          <div className="rounded-[10px] bg-[#f6f8fb] p-[14px]">
            <p className="text-[11px] text-[#768192]">Nama</p>
            <p className="mt-[5px] text-[14px] font-semibold text-[#1c2738]">
              {user.name}
            </p>
          </div>
          <div className="rounded-[10px] bg-[#f6f8fb] p-[14px]">
            <p className="text-[11px] text-[#768192]">Username</p>
            <p className="mt-[5px] text-[14px] font-semibold text-[#1c2738]">
              {user.username}
            </p>
          </div>
          <div className="rounded-[10px] bg-[#f6f8fb] p-[14px]">
            <p className="text-[11px] text-[#768192]">Peran</p>
            <p className="mt-[5px] text-[14px] font-semibold text-[#1c2738]">
              Kasir
            </p>
          </div>
          <div className="rounded-[10px] bg-[#f6f8fb] p-[14px]">
            <p className="text-[11px] text-[#768192]">Kata sandi</p>
            <p
              className="mt-[5px] text-[14px] font-semibold tracking-widest text-[#1c2738]"
              aria-label="Kata sandi disembunyikan"
            >
              ••••••••
            </p>
          </div>
        </div>
        <p className="text-[12px] leading-[1.5] text-[#768192]">
          Kata sandi tidak dapat dilihat atau diubah dari akun kasir. Hubungi
          Owner jika membutuhkan bantuan login.
        </p>
      </section>
    </div>
  );
}
