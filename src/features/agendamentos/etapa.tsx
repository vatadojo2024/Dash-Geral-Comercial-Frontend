"use client";

import { Ban, CalendarClock, CheckCircle2, CircleHelp, TriangleAlert, UserX, type LucideIcon } from "lucide-react";
import {
  COR_DO_STATUS,
  ROTULO_DO_STATUS,
  STATUS_DA_ETAPA,
  type CorDaEtapa,
  type EtapaDaCall,
  type StatusDaEtapa,
} from "@/lib/agendamentos/etapaDaCall";
import { cn } from "@/lib/utils/cn";

// ---------------------------------------------------------------------------
// A cor da etapa na tela: só como ACENTO (barra na lateral e badge de fundo
// suave), nunca no card inteiro, e sempre com ícone e texto. Tokens do DS:
// sucesso, erro, aviso (alerta), cinza e neutro (o visual padrão do card).
// ---------------------------------------------------------------------------

const CLASSES: Record<CorDaEtapa, { barra: string; tag: string }> = {
  sucesso: { barra: "bg-sucesso-forte", tag: "tag-success" },
  erro: { barra: "bg-erro-forte", tag: "tag-error" },
  aviso: { barra: "bg-aviso-forte", tag: "tag-warning" },
  cinza: { barra: "bg-cinza", tag: "border-cinza/40 bg-cinza/15 text-cinza-claro" },
  neutro: { barra: "bg-white/25", tag: "text-texto-sec" },
};

const ICONE: Record<StatusDaEtapa, LucideIcon> = {
  realizada: CheckCircle2,
  no_show: UserX,
  cancelada: Ban,
  sem_atualizacao: TriangleAlert,
  agendada: CalendarClock,
  nao_identificada: CircleHelp,
};

/**
 * "Cancelada" fica esmaecida (60%) na Fila e no Calendário, com barra, ícone e
 * rótulo mantidos, para não se confundir com "Agendada" (pedido de 10/12/2026).
 * As demais etapas não mudam de opacidade.
 */
export const classeDeEsmaecer = (etapa: EtapaDaCall) => (etapa.status === "cancelada" ? "opacity-60" : null);

/** Barra de acento na lateral esquerda. O pai precisa de `relative` e `overflow-hidden`. */
export function BarraDaEtapa({ etapa, largura = "w-1" }: { etapa: EtapaDaCall; largura?: string }) {
  return <span aria-hidden className={cn("absolute inset-y-0 left-0", largura, CLASSES[etapa.cor].barra)} />;
}

export function EtapaBadge({ etapa, className }: { etapa: EtapaDaCall; className?: string }) {
  const Icone = ICONE[etapa.status];
  return (
    <span className={cn("tag shrink-0", CLASSES[etapa.cor].tag, className)} title="Etapa do lead na Clint">
      <Icone className="h-3 w-3" aria-hidden />
      {etapa.rotulo}
    </span>
  );
}

// As 5 cores. "Etapa não identificada" é neutra como "Agendada" e vem citada junto.
const DA_LEGENDA: StatusDaEtapa[] = ["agendada", "sem_atualizacao", "realizada", "no_show", "cancelada"];

export function LegendaDasEtapas({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-texto-sec", className)} aria-label="Legenda das cores pela etapa do lead na Clint">
      {DA_LEGENDA.map((s) => {
        const Icone = ICONE[s];
        return (
          <li key={s} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("h-3 w-1 rounded-full", CLASSES[COR_DO_STATUS[s]].barra)} />
            <Icone className="h-3.5 w-3.5" aria-hidden />
            {ROTULO_DO_STATUS[s]}
            {s === "agendada" && <span className="text-texto-sec/70">(ou etapa não identificada)</span>}
          </li>
        );
      })}
    </ul>
  );
}

export function FiltroDeEtapa({
  valor,
  onChange,
  contagem,
}: {
  valor: StatusDaEtapa | null;
  onChange: (s: StatusDaEtapa | null) => void;
  contagem: Partial<Record<StatusDaEtapa, number>>;
}) {
  return (
    <select
      aria-label="Filtrar a fila pelo status"
      value={valor ?? ""}
      onChange={(e) => onChange((e.target.value || null) as StatusDaEtapa | null)}
      className={cn("h-9 rounded-lg border border-borda bg-painel-claro px-2 text-sm", valor ? "text-texto" : "text-texto-sec")}
    >
      <option value="">Todos os status</option>
      {STATUS_DA_ETAPA.map((s) => (
        <option key={s} value={s}>
          {ROTULO_DO_STATUS[s]} ({contagem[s] ?? 0})
        </option>
      ))}
    </select>
  );
}
