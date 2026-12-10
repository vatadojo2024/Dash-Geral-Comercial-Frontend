import type { Etapa } from "@/lib/api/contracts";

// ---------------------------------------------------------------------------
// Cor e rótulo do agendamento pela etapa ATUAL do lead na Clint, cruzada com o
// horário da 1ª call (pedido de 10/12/2026). Só visual: usa o que
// GET /api/agendamentos/primeira-call já devolve (`etapa_atual`, da tabela
// `leads`, e `call_at`). A rota NÃO manda `no_show_count`, então não existe a
// cor "Remarcada": o lead remarcado depois de no-show cai em "Agendada".
//
// Os códigos são os do de-para do backend (clint-mapper.ts), comparados
// exatamente como vêm da API. Atenção: o no-show geral é "no-show", com hífen.
// ---------------------------------------------------------------------------

/** As etapas de cada cor. Para ajustar a regra, mexa só aqui. */
export const ETAPAS_DA_CALL = {
  /** Verde, "Realizada", em qualquer horário. */
  realizada: [
    "em_atendimento",
    "2a_call_agendada",
    "3a_call_agendada",
    "4a_call_agendada",
    "5a_mais_call_agendada",
    "fup_pos_pitch",
    "fechado",
  ],
  /** Vermelho, "No-show". */
  noShow: ["no_show_1a", "no-show"],
  /** Cinza, "Cancelada", se a call ainda é futura; se já passou, verde ("Realizada"). */
  canceladaSeFutura: ["fup_infinito_perdido", "blacklist"],
  /** Neutro, "Agendada"; âmbar, "Sem atualização", passado o limite abaixo. */
  primeiraCall: ["1a_call_agendada"],
} as const satisfies Record<string, readonly Etapa[]>;

/** Quanto tempo depois do horário da call o card em 1a_call_agendada fica âmbar. */
export const LIMITE_SEM_ATUALIZACAO_MS = 2 * 60 * 60 * 1000;

export type StatusDaEtapa = "realizada" | "no_show" | "cancelada" | "sem_atualizacao" | "agendada" | "nao_identificada";
/** Tokens do design system: sucesso, erro, aviso (alerta), cinza e neutro (o visual padrão do card). */
export type CorDaEtapa = "sucesso" | "erro" | "cinza" | "aviso" | "neutro";

export const COR_DO_STATUS: Record<StatusDaEtapa, CorDaEtapa> = {
  realizada: "sucesso",
  no_show: "erro",
  cancelada: "cinza",
  sem_atualizacao: "aviso",
  agendada: "neutro",
  nao_identificada: "neutro",
};

export const ROTULO_DO_STATUS: Record<StatusDaEtapa, string> = {
  realizada: "Realizada",
  no_show: "No-show",
  cancelada: "Cancelada",
  sem_atualizacao: "Sem atualização",
  agendada: "Agendada",
  nao_identificada: "Etapa não identificada",
};

/** A ordem da legenda e do filtro. */
export const STATUS_DA_ETAPA: readonly StatusDaEtapa[] = [
  "agendada",
  "sem_atualizacao",
  "realizada",
  "no_show",
  "cancelada",
  "nao_identificada",
];

export type EtapaDaCall = { status: StatusDaEtapa; cor: CorDaEtapa; rotulo: string };

const contem = (lista: readonly string[], etapa: string) => lista.includes(etapa);

/**
 * A função ÚNICA de cor e rótulo, usada pela Fila e pelo Calendário. O horário
 * é um instante absoluto (`call_at` com fuso), então "passou há 2 horas" é o
 * mesmo em America/Sao_Paulo ou em qualquer outro fuso.
 */
export function etapaDaCall(etapaAtual: string | null | undefined, callAt: string, agora: Date): EtapaDaCall {
  const t = Date.parse(callAt);
  const passouHa = Number.isNaN(t) ? null : agora.getTime() - t;
  const status = statusDe(etapaAtual ?? null, passouHa);
  return { status, cor: COR_DO_STATUS[status], rotulo: ROTULO_DO_STATUS[status] };
}

function statusDe(etapa: string | null, passouHa: number | null): StatusDaEtapa {
  if (etapa === null) return "nao_identificada";
  if (contem(ETAPAS_DA_CALL.realizada, etapa)) return "realizada";
  if (contem(ETAPAS_DA_CALL.noShow, etapa)) return "no_show";
  // Sem horário legível, a call conta como futura (não se afirma que aconteceu).
  if (contem(ETAPAS_DA_CALL.canceladaSeFutura, etapa)) return passouHa !== null && passouHa >= 0 ? "realizada" : "cancelada";
  if (contem(ETAPAS_DA_CALL.primeiraCall, etapa)) {
    return passouHa !== null && passouHa > LIMITE_SEM_ATUALIZACAO_MS ? "sem_atualizacao" : "agendada";
  }
  return "nao_identificada";
}

/** O mesmo cálculo para um agendamento: a Fila e o Calendário chamam ESTA função. */
export const etapaDoAgendamento = (ag: { etapa_atual: string | null; call_at: string }, agora: Date) =>
  etapaDaCall(ag.etapa_atual, ag.call_at, agora);
