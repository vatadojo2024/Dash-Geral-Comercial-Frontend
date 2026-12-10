import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AgendamentoPrimeiraCall } from "@/lib/agendamentos/primeiraCall";
import { AgendamentoCard } from "./AgendamentoCard";
import { CalendarioAgendamentos } from "./CalendarioAgendamentos";

// Fila e Calendário com a MESMA cor para o mesmo agendamento: renderiza o card
// da fila e o calendário (visão de semana) e compara o status da etapa e o
// rótulo de cada evento nos dois.

const AGORA = new Date("2026-12-10T15:00:00-03:00");
const HOJE = "2026-12-10";

function ag(id: string, etapa: string | null, dia: string, hora: string): AgendamentoPrimeiraCall {
  const [a, m, d] = dia.split("-");
  return {
    evento_id: id,
    deal_id: null,
    lead_id: null,
    closer_id: "marcio",
    closer_nome: "Marcio",
    lead_nome: `Lead ${id}`,
    lead_email: null,
    lead_telefone: null,
    call_at: `${dia}T${hora}:00-03:00`,
    data_br: `${d}/${m}/${a}`,
    hora_br: hora,
    dia,
    urgencia: null,
    sdr_nome: null,
    link_call: null,
    patrimonio: null,
    renda: null,
    produto_indicado: null,
    produto_variante: null,
    link_crm: null,
    etapa_atual: etapa,
    agendado_em: null,
  };
}

const ITENS = [
  ag("verde", "em_atendimento", "2026-12-08", "10:00"),
  ag("vermelho", "no-show", "2026-12-09", "11:00"),
  ag("ambar", "1a_call_agendada", "2026-12-10", "11:00"),
  ag("neutro", "1a_call_agendada", "2026-12-10", "16:00"),
  ag("cinza", "blacklist", "2026-12-11", "09:00"),
  ag("verde-fup", "fup_infinito_perdido", "2026-12-09", "09:00"),
  ag("sem-etapa", null, "2026-12-12", "10:00"),
];

// Status da etapa e rótulo do elemento com data-evento=id, no HTML renderizado.
type Achado = { status: string; rotulo: string; classes: string[]; interior: string };

function etapaNoHtml(html: string, id: string): Achado[] {
  const re = new RegExp(`<(?:article|button)[^>]*data-evento="${id}"[^>]*data-etapa="([a-z_]+)"[^>]*>`, "g");
  const achados: Achado[] = [];
  for (const m of html.matchAll(re)) {
    const resto = html.slice(m.index! + m[0].length);
    const fim = resto.search(/<\/(?:article|button)>/);
    const interior = resto.slice(0, fim);
    const classes = (/class="([^"]*)"/.exec(m[0])?.[1] ?? "").split(/\s+/);
    achados.push({ status: m[1], rotulo: interior.replace(/<[^>]+>/g, " "), classes, interior });
  }
  return achados;
}

describe("Fila e Calendário mostram a mesma cor para o mesmo agendamento", () => {
  const noop = () => {};
  const calendario = renderToStaticMarkup(
    createElement(CalendarioAgendamentos, {
      itens: ITENS,
      carregando: false,
      visao: "semana",
      onVisao: noop,
      ancora: HOJE,
      onAncora: noop,
      hoje: HOJE,
      agora: AGORA,
      onAbrir: noop,
    }),
  );

  const ESPERADO: Record<string, [string, string]> = {
    verde: ["realizada", "Realizada"],
    vermelho: ["no_show", "No-show"],
    ambar: ["sem_atualizacao", "Sem atualização"],
    neutro: ["agendada", "Agendada"],
    cinza: ["cancelada", "Cancelada"],
    "verde-fup": ["realizada", "Realizada"],
    "sem-etapa": ["nao_identificada", "Etapa não identificada"],
  };

  for (const item of ITENS) {
    it(`${item.evento_id} (${item.etapa_atual ?? "sem etapa"}): mesmo status e rótulo no card da fila e no calendário`, () => {
      const fila = etapaNoHtml(renderToStaticMarkup(createElement(AgendamentoCard, { ag: item, agora: AGORA, hoje: HOJE, onAbrir: noop })), item.evento_id);
      const noCalendario = etapaNoHtml(calendario, item.evento_id);
      const [status, rotulo] = ESPERADO[item.evento_id];
      expect(fila).toHaveLength(1);
      // O chip da grade e o card da agenda (tela estreita) do calendário.
      expect(noCalendario.length).toBeGreaterThanOrEqual(1);
      for (const x of [...fila, ...noCalendario]) {
        expect(x.status).toBe(status);
        expect(x.rotulo).toContain(rotulo); // a cor nunca vem sem o rótulo
      }
    });
  }
});

describe("Cancelada fica esmaecida na Fila e no Calendário; as demais etapas não", () => {
  const noop = () => {};
  const calendario = renderToStaticMarkup(
    createElement(CalendarioAgendamentos, {
      itens: ITENS,
      carregando: false,
      visao: "semana",
      onVisao: noop,
      ancora: HOJE,
      onAncora: noop,
      hoje: HOJE,
      agora: AGORA,
      onAbrir: noop,
    }),
  );
  const todos = ITENS.flatMap((item) => [
    ...etapaNoHtml(renderToStaticMarkup(createElement(AgendamentoCard, { ag: item, agora: AGORA, hoje: HOJE, onAbrir: noop })), item.evento_id),
    ...etapaNoHtml(calendario, item.evento_id),
  ]);

  it("só os elementos com status Cancelada têm opacity-60, no card da fila e no evento do calendário", () => {
    const cancelados = todos.filter((x) => x.status === "cancelada");
    expect(cancelados.length).toBeGreaterThanOrEqual(2); // card da fila + evento do calendário
    for (const x of todos) expect(x.classes.includes("opacity-60")).toBe(x.status === "cancelada");
    // Nenhuma outra etapa esmaece por esta regra, nem a "Agendada" (que é a que se confundia).
    expect(todos.filter((x) => x.status === "agendada").every((x) => !x.classes.includes("opacity-60"))).toBe(true);
  });

  it("esmaecida, a Cancelada mantém a barra cinza, o ícone e o rótulo", () => {
    for (const x of todos.filter((y) => y.status === "cancelada")) {
      expect(x.interior).toMatch(/class="absolute inset-y-0 left-0 [^"]*bg-cinza"/); // a barra, não o fundo do badge
      expect(x.interior).toContain("<svg");
      expect(x.rotulo).toContain("Cancelada");
    }
  });
});
