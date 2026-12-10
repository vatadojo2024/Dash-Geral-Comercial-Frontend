import { describe, expect, it } from "vitest";
import { ETAPAS } from "@/lib/api/contracts";
import { ETAPAS_DA_CALL, etapaDaCall, LIMITE_SEM_ATUALIZACAO_MS } from "./etapaDaCall";

// Agora: 10/12/2026, 15:00 em Brasília. Os horários das calls vêm com o fuso,
// como `call_at` da API.
const AGORA = new Date("2026-12-10T15:00:00-03:00");
const AMANHA = "2026-12-11T10:00:00-03:00";
const HA_1_HORA = "2026-12-10T14:00:00-03:00";
const HA_3_HORAS = "2026-12-10T12:00:00-03:00";
const ONTEM = "2026-12-09T10:00:00-03:00";

const cor = (etapa: string | null, callAt: string) => {
  const e = etapaDaCall(etapa, callAt, AGORA);
  return [e.cor, e.rotulo];
};

describe("cor e rótulo pela etapa da Clint e o horário da call (10/12/2026)", () => {
  it("em_atendimento: verde, Realizada", () => {
    expect(cor("em_atendimento", AMANHA)).toEqual(["sucesso", "Realizada"]);
  });

  it("2a_call_agendada: verde, Realizada", () => {
    expect(cor("2a_call_agendada", ONTEM)).toEqual(["sucesso", "Realizada"]);
  });

  it("no_show_1a: vermelho, No-show", () => {
    expect(cor("no_show_1a", ONTEM)).toEqual(["erro", "No-show"]);
  });

  it("no-show (o geral, com hífen): vermelho, No-show", () => {
    expect(cor("no-show", ONTEM)).toEqual(["erro", "No-show"]);
    // Com underline não é o código do backend: não vira No-show.
    expect(cor("no_show", ONTEM)).toEqual(["neutro", "Etapa não identificada"]);
  });

  it("1a_call_agendada com a call amanhã: neutro, Agendada", () => {
    expect(cor("1a_call_agendada", AMANHA)).toEqual(["neutro", "Agendada"]);
  });

  it("1a_call_agendada que passou há 1 hora: neutro, Agendada", () => {
    expect(cor("1a_call_agendada", HA_1_HORA)).toEqual(["neutro", "Agendada"]);
  });

  it("1a_call_agendada que passou há 3 horas: âmbar, Sem atualização", () => {
    expect(cor("1a_call_agendada", HA_3_HORAS)).toEqual(["aviso", "Sem atualização"]);
  });

  it("1a_call_agendada: exatamente 2 horas ainda é Agendada; um minuto depois, Sem atualização", () => {
    const callAt = (msAtras: number) => new Date(AGORA.getTime() - msAtras).toISOString();
    expect(cor("1a_call_agendada", callAt(LIMITE_SEM_ATUALIZACAO_MS))).toEqual(["neutro", "Agendada"]);
    expect(cor("1a_call_agendada", callAt(LIMITE_SEM_ATUALIZACAO_MS + 60_000))).toEqual(["aviso", "Sem atualização"]);
  });

  it("fup_infinito_perdido com a call futura: cinza, Cancelada", () => {
    expect(cor("fup_infinito_perdido", AMANHA)).toEqual(["cinza", "Cancelada"]);
  });

  it("fup_infinito_perdido com a call passada: verde, Realizada", () => {
    expect(cor("fup_infinito_perdido", HA_1_HORA)).toEqual(["sucesso", "Realizada"]);
  });

  it("blacklist com a call futura: cinza, Cancelada", () => {
    expect(cor("blacklist", AMANHA)).toEqual(["cinza", "Cancelada"]);
  });

  it("etapa nula: neutro, Etapa não identificada (o card não quebra)", () => {
    expect(etapaDaCall(null, AMANHA, AGORA)).toEqual({ status: "nao_identificada", cor: "neutro", rotulo: "Etapa não identificada" });
    expect(cor("Primeira Call Agendada", AMANHA)).toEqual(["neutro", "Etapa não identificada"]); // o nome da Clint não é o código
    expect(cor("1a_call_agendada", "data ilegível")).toEqual(["neutro", "Agendada"]);
  });

  it("todo código de etapa do contrato tem cor, e nenhum está em duas listas", () => {
    const listas = Object.values(ETAPAS_DA_CALL).flat() as string[];
    expect([...listas].sort()).toEqual([...ETAPAS].sort());
    expect(new Set(listas).size).toBe(listas.length);
  });
});
