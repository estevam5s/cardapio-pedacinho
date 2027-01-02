import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminAtual } from "@/lib/auth";
import { FormLogin } from "./FormLogin";
import { TituloLogin } from "./TituloLogin";

export default async function LoginPage() {
  if (await adminAtual()) redirect("/admin");
  const jar = await cookies();
  const tema = jar.get("pdc_tema")?.value === "dark" ? "dark" : "light";
  const paleta = jar.get("pdc_paleta")?.value ?? "pedacinho";
  return (
    <div data-theme={tema} data-palette={paleta} className="cb relative isolate grid min-h-screen place-items-center overflow-hidden px-4 py-10">
      <div className="cb-mesh pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <main className="grid w-full max-w-[980px] overflow-hidden rounded-[30px] shadow-[var(--cb-shadow-pop)] lg:grid-cols-[1.05fr_1fr]">
        <section className="cb-ocean relative hidden flex-col justify-between overflow-hidden rounded-none p-10 lg:flex">
          <Image src="/img/mural-capita.jpg" alt="" fill className="object-cover opacity-[.16] mix-blend-luminosity" sizes="50vw" priority />
          <div className="relative flex items-center gap-3">
            <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/90">
              <Image src="/img/logo.png" alt="" width={46} height={37} priority />
            </span>
            <span className="leading-tight">
              <b className="block text-[17px]">Pedacinho do Céu</b>
              <small className="text-[13px] opacity-75">Pântano do Sul, Florianópolis</small>
            </span>
          </div>
          <div className="relative">
            <p className="text-[34px] font-semibold leading-[1.08] tracking-[-0.025em]">
              O cardápio do restaurante,
              <br />
              <span className="text-[var(--cb-oc-1)]">na palma da mão.</span>
            </p>
            <ul className="mt-6 grid gap-2.5 text-[14px] opacity-85">
              <li>Preços e itens mudam no site na hora</li>
              <li>Esgotados, destaques e fotos em um clique</li>
              <li>Histórico de tudo o que foi alterado</li>
            </ul>
          </div>
        </section>

        <section className="cb-pane rounded-none bg-[var(--cb-glass-2)] px-7 py-10 sm:px-12">
          <div className="mx-auto w-full max-w-sm">
            <Image src="/img/logo.png" alt="Pedacinho do Céu" width={96} height={76} className="mb-6 lg:hidden" />
            <TituloLogin />
            <FormLogin />
            <Link href="/" className="cb-muted mt-8 inline-block text-[13px] underline-offset-4 hover:underline">
              Voltar para o cardápio
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
