import { createFileRoute } from "@tanstack/react-router";
import {
  STORE,
  formatClock,
  pedidoLabel,
  supabaseAnon as supabase,
  todayRange,
  useNow,
  useRealtime,
  type Pedido,
} from "@/lib/kds";

const PANTALLA_COLS =
  "id,serie,numero_pedido,estado,tipo_pedido,franja_recogida,cogido_at,listo_at";

export const Route = createFileRoute("/pantalla")({
  head: () => ({
    meta: [
      { title: "Pedidos listos · Yo Llevo la Tarta" },
      {
        name: "description",
        content: "Pantalla de recogida con los números de pedido listos para recoger.",
      },
      { property: "og:title", content: "Pedidos listos · Yo Llevo la Tarta" },
      {
        property: "og:description",
        content: "Números de pedido listos para recoger en Yo Llevo la Tarta.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PickupScreen,
});

async function load() {
  const { start, end } = todayRange();
  const [prep, listos] = await Promise.all([
    supabase
      .from("pedidos")
      .select(PANTALLA_COLS)
      .eq("store_id", STORE)
      .eq("tipo_pedido", "en_tienda")
      .eq("estado", "preparando")
      .order("cogido_at"),
    supabase
      .from("pedidos")
      .select(PANTALLA_COLS)
      .eq("store_id", STORE)
      .or(
        `and(tipo_pedido.eq.en_tienda,estado.eq.listo),and(tipo_pedido.eq.recoger,estado.eq.en_nevera,franja_recogida.gte.${start},franja_recogida.lt.${end})`,
      ),
  ]);
  if (prep.error) throw prep.error;
  if (listos.error) throw listos.error;
  return {
    prep: (prep.data ?? []) as Pedido[],
    listos: (listos.data ?? []) as Pedido[],
  };
}

function PickupScreen() {
  const { data } = useRealtime(load, { prep: [], listos: [] }, supabase, [
    "pedidos",
  ]);
  const now = useNow();

  const ready = data.listos
    .filter((p) => {
      if (p.tipo_pedido === "en_tienda")
        return p.listo_at && now - new Date(p.listo_at).getTime() < 5 * 60_000;
      return p.franja_recogida && new Date(p.franja_recogida).getTime() - now <= 5 * 60_000;
    })
    .sort((a, b) => (b.listo_at ?? "").localeCompare(a.listo_at ?? ""));

  // A10: diseño de Comunicación (T-006, recogida_01, 1920 × 1080). Solo presentación: mismos pedidos, mismos
  // datos y mismo tiempo real. Fuente y colores acotados a esta pantalla; la pantalla de trabajo no cambia.
  return (
    <main className="relative grid min-h-screen grid-cols-2 grid-rows-[1fr_auto] text-center text-[#4A1C12]" style={{ fontFamily: FUENTE }}>
      <style>{COOPER}</style>
      <div className="absolute top-6 left-8 flex items-center gap-3">
        <img src="/brand/yllt-sello.webp" alt="Yo Llevo la Tarta" width={600} height={590} className="h-20 w-auto" />
      </div>
      <div className="absolute top-6 right-8 text-2xl tabular-nums text-[#4A1C12]/60" style={{ fontFamily: "system-ui, sans-serif" }}>
        {formatClock(now)}
      </div>
      <h1 className="sr-only">Estado de los pedidos</h1>

      <section className="flex flex-col items-start bg-[#F8B6CD] px-16 pt-28">
        <h2 className="text-[88px] leading-none">Preparando</h2>
        <div className="mt-12 grid w-full grid-cols-2 justify-items-start gap-x-16 gap-y-6">
          {data.prep.map((p) => (
            <span key={p.id} className="text-[8.5rem] leading-none tabular-nums">
              {pedidoLabel(p)}
            </span>
          ))}
        </div>
      </section>

      <section className="flex flex-col items-start bg-white px-16 pt-28">
        {/* A10.2: textos de Comunicación (pantalla.*). */}
        <h2 className="text-[88px] leading-none text-[#FF4814]" style={{ textShadow: "3px 3px 0 #F8B6CD" }}>
          ¡Listo! <span className="mt-3 block text-[40px] text-[#4A1C12]" style={{ textShadow: "none" }}>Pásate a recogerlo</span>
        </h2>
        <div className="mt-12 grid w-full grid-cols-2 justify-items-start gap-x-16 gap-y-6">
          {ready.map((p) => (
            <span
              key={p.id}
              className="animate-in zoom-in-95 fade-in text-[10rem] leading-none text-[#FF4814] tabular-nums duration-300"
              style={{ textShadow: "4px 4px 0 #F8B6CD" }}
            >
              {pedidoLabel(p)}
            </span>
          ))}
        </div>
      </section>
      {data.prep.length === 0 && ready.length === 0 && (
        <p className="absolute inset-x-0 top-1/2 mx-auto w-fit -translate-y-1/2 rounded-[32px] bg-white px-12 py-8 text-[48px] leading-tight shadow-lg">
          Todo listo por aquí. ¿Te animas con una tarta?
        </p>
      )}
      <footer className="col-span-2 flex h-24 items-center justify-center bg-[#4A1C12] text-[40px] text-[#FDE4EC]">
        Busca tu número 🍰
      </footer>
    </main>
  );
}

const FUENTE = '"Cooper Nouveau", Georgia, serif';
const COOPER = `@font-face { font-family: "Cooper Nouveau"; src: url("/fonts/cooper-nouveau-regular.woff2") format("woff2"); font-weight: 400; font-display: swap; }`;
