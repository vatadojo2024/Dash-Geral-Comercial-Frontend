import { operadoresDoMes } from "@/lib/mock/operadores_sdr";
import fs from "node:fs";
import path from "node:path";
import {
  agregarDashboard,
  INICIO_QUALIFICADOS_DO_CARD,
  mesesDisponiveis,
  montarTime,
  qualificadosDoCard,
  totalDosQualificados,
} from "@/lib/data/sdrDashboard";
import { describe, expect, it } from "vitest";
import type { SdrDashboardPayload } from "@/lib/data/sdrDashboard";
import {
  agregarLideranca,
  allocateIntegersWithTarget,
  normalizarCloser,
  SEM_CLOSER,
  semanasDoMes,
  traduzirQualificacao,
  weekOfMonth,
} from "./lideranca";

// O time do mês como a rota de operadores manda (no modo demonstração).
const timeDe = (mes: string) => montarTime(operadoresDoMes(mes));

describe("weekOfMonth (5.11)", () => {
  // Junho/2026 começa numa segunda (dow=1)
  it("calcula a semana de calendário dentro do mês", () => {
    expect(weekOfMonth("2026-06-01")).toBe(1);
    expect(weekOfMonth("2026-06-06")).toBe(1); // sábado fecha a 1ª semana
    expect(weekOfMonth("2026-06-07")).toBe(2); // domingo abre a 2ª
    expect(weekOfMonth("2026-06-30")).toBe(5);
  });

  it("semanasDoMes devolve a última semana do mês", () => {
    expect(semanasDoMes("2026-06")).toBe(5);
  });
});

describe("normalizarCloser (5.1)", () => {
  it("gilberto e giba viram Giba; demais mantidos", () => {
    expect(normalizarCloser("Gilberto")).toBe("Giba");
    expect(normalizarCloser("giba")).toBe("Giba");
    expect(normalizarCloser("Marcio")).toBe("Marcio");
  });
});

describe("traduzirQualificacao (5.9)", () => {
  it("traduz as categorias do marketing para produto/perfil", () => {
    expect(traduzirQualificacao("sem qualificacao")).toBe("Masterclass");
    expect(traduzirQualificacao("qualificado qc")).toBe("QC");
    expect(traduzirQualificacao("MQL+")).toBe("Black");
    expect(traduzirQualificacao("umql")).toBe("Private");
    expect(traduzirQualificacao("outro valor")).toBe("outro valor");
    expect(traduzirQualificacao("")).toBe("Nao informado");
  });
});

describe("allocateIntegersWithTarget (5.10)", () => {
  it("arredonda por maiores restos somando exatamente o alvo", () => {
    expect(allocateIntegersWithTarget([1.4, 1.4, 1.2], 4)).toEqual([2, 1, 1]);
    expect(allocateIntegersWithTarget([2.5, 2.5], 5)).toEqual([3, 2]);
    expect(allocateIntegersWithTarget([0, 0, 0], 0)).toEqual([0, 0, 0]);
  });
});

// Payload mínimo para testar a agregação completa da liderança
function payloadBase(): SdrDashboardPayload {
  return {
    // Glaucio: 4 agendadas dia 02 (semana 1) + 3 dia 09 (semana 2); 1 futura dia 20
    agendadas: [
      { sdr: "Glaucio", data_referencia: "2026-06-02", total: 4 },
      { sdr: "Glaucio", data_referencia: "2026-06-09", total: 3 },
      { sdr: "Glaucio", data_referencia: "2026-06-20", total: 1 },
      { sdr: "Benhur", data_referencia: "2026-06-02", total: 2 },
    ],
    realizadas: [
      { sdr: "Glaucio", data_referencia: "2026-06-02", total: 3 },
      { sdr: "Glaucio", data_referencia: "2026-06-09", total: 2 },
      { sdr: "Benhur", data_referencia: "2026-06-02", total: 2 },
    ],
    no_show: [{ sdr: "Glaucio", data_referencia: "2026-06-02", total: 1 }],
    por_produto: [
      { sdr: "Glaucio", data_referencia: "2026-06-02", produto: "Ninja", total: 2 },
      { sdr: "Glaucio", data_referencia: "2026-06-02", produto: "Quebrando Código", total: 3 },
    ],
    remarcadas: [],
    marketing_leads: [
      { data_referencia: "2026-06-02", total: 10 },
      { data_referencia: "2026-06-09", total: 8 },
    ],
    marketing_qualificados: [
      { data_referencia: "2026-06-02", qualificacao: "mql", total: 3 },
      { data_referencia: "2026-06-02", qualificacao: "sem qualificacao", total: 2 },
      { data_referencia: "2026-06-09", qualificacao: "umql", total: 1 },
    ],
    closer_agendadas: [
      { closer: "Marcio", data_referencia: "2026-06-02", total: 3 },
      { closer: "Gilberto", data_referencia: "2026-06-02", total: 1 },
      // dia 09 sem closer → vai para "Sem Closer"
    ],
    closer_realizadas: [],
    closer_no_show: [],
    closer_por_produto: [],
    closer_remarcadas: [],
    lideranca_erro: null,
  };
}

describe("agregarLideranca", () => {
  const HOJE = "2026-06-11";

  it("comparecimento só conta calls até hoje (5.8)", () => {
    const l = agregarLideranca(payloadBase(), "2026-06", null, HOJE, timeDe("2026-06"));
    const glaucio = l.comparecimentoPorSdr.find((c) => c.sdr === "glaucio")!;
    expect(glaucio.agendadasAteHoje).toBe(7); // a futura (dia 20) fica fora
    expect(glaucio.ocorridas).toBe(5);
    expect(glaucio.noShow).toBe(1);
    expect(glaucio.taxa).toBeCloseTo(71.4);
  });

  it("funil de marketing: entraram, qualificados e desqualificados (5.9)", () => {
    const l = agregarLideranca(payloadBase(), "2026-06", null, HOJE, timeDe("2026-06"));
    expect(l.kpis.leadsEntraram).toBe(18);
    expect(l.kpis.leadsQualificados).toBe(6);
    expect(l.kpis.leadsDesqualificados).toBe(12);
  });

  it("produtos no recorte traduzidos e em ordem decrescente", () => {
    const l = agregarLideranca(payloadBase(), "2026-06", null, HOJE, timeDe("2026-06"));
    expect(l.produtosNoRecorte[0]).toEqual({ produto: "Ninja", total: 3 });
    expect(l.produtosNoRecorte).toContainEqual({ produto: "Masterclass", total: 2 });
    expect(l.produtosNoRecorte).toContainEqual({ produto: "Private", total: 1 });
  });

  it("filtro de semana restringe o recorte (5.11), menos as métricas da equipe", () => {
    const semana2 = agregarLideranca(payloadBase(), "2026-06", 2, HOJE, timeDe("2026-06"));
    expect(semana2.kpis.leadsEntraram).toBe(8); // só o dia 09
    const glaucio = semana2.comparecimentoPorSdr.find((c) => c.sdr === "glaucio")!;
    expect(glaucio.agendadasAteHoje).toBe(3);
    // Equipe ignora a semana: qualificados do mês inteiro (Ninja 2 + ⌊3 QC/3⌋ + Benhur 0)
    expect(semana2.equipe.qualificadosMes).toBe(3);
  });

  it("matriz SDR×Closer: proporcional por dia, com Sem Closer e soma exata (5.10)", () => {
    const l = agregarLideranca(payloadBase(), "2026-06", null, HOJE, timeDe("2026-06"));
    expect(l.matriz.closers).toContain("Giba"); // Gilberto normalizado
    expect(l.matriz.closers).toContain(SEM_CLOSER);
    const glaucio = l.matriz.linhas.find((li) => li.sdr === "glaucio")!;
    // dia 02: 4 calls → Marcio 3, Giba 1 (proporção 3:1); dia 09 e 20 sem closer
    expect(glaucio.valores["Marcio"]).toBe(3);
    expect(glaucio.valores["Giba"]).toBe(1);
    expect(glaucio.valores[SEM_CLOSER]).toBe(4);
    expect(glaucio.total).toBe(8);
    const soma = Object.values(glaucio.valores).reduce((a, b) => a + b, 0);
    expect(soma).toBe(glaucio.total);
  });

  it("métricas da equipe: meta atual 150 e progresso com faltam X (5.5)", () => {
    const l = agregarLideranca(payloadBase(), "2026-06", null, HOJE, timeDe("2026-06"));
    expect(l.equipe.metas).toEqual([150, 188, 225]);
    expect(l.equipe.metaAtual).toBe(150);
    expect(l.equipe.metasBatidas).toBe(0);
    expect(l.equipe.progresso[0].faltam).toBe(150 - l.equipe.qualificadosMes);
  });
});

describe("Métricas da equipe = soma dos cards, de dez/2026 em diante (pedido de 07/12/2026)", () => {
  const HOJE = "2026-12-07";
  // Dezembro com Arthur e Fátima na regra padrão (Ninja fora, 3 QC = +1).
  const base = operadoresDoMes("2026-12");
  const timePadrao = montarTime({ ...base, operadores: base.operadores.map((o) => ({ ...o, regra_ninja_qc: false })) });
  const produto = (sdr: string, dia: string, nome: string, total: number) => ({ sdr, data_referencia: `2026-12-${dia}`, produto: nome, total });
  // Exemplo do backend para Arthur e Fátima: 12 QC, 20 Ninja e 9 Black → 13 cada.
  const exemplo = (sdr: string) => [produto(sdr, "02", "QC", 12), produto(sdr, "03", "Ninja", 20), produto(sdr, "04", "Black", 9)];
  const dezembro: SdrDashboardPayload = {
    ...payloadBase(),
    por_produto: [
      ...exemplo("Arthur"),
      ...exemplo("Fatima Consuelo"),
      produto("Glaucio", "02", "Ninja", 6),
      produto("Glaucio", "03", "Black", 30),
      produto("Delrue", "03", "Prime", 4),
      produto("Hana", "02", "Black", 5), // o pool sai da equipe em dezembro
    ],
  };

  it("em dez/2026, o total da equipe é a soma dos cards e o total do topo da aba SDR", () => {
    const l = agregarLideranca(dezembro, "2026-12", null, HOJE, timePadrao);
    const cards = agregarDashboard(dezembro, "2026-12", timePadrao).sdrs.filter((s) => !s.pool);
    expect(l.equipe.qualificadosMes).toBe(cards.reduce((a, m) => a + qualificadosDoCard(m), 0));
    expect(l.equipe.qualificadosMes).toBe(totalDosQualificados(cards).total);
    expect(l.equipe.qualificadosMes).toBe(60); // Arthur 13 + Fátima 13 + Glaucio 30 + Guilherme 4 (antes: 111)
    // A meta não muda; barras, "Faltam X" e a tabela-resumo seguem o número novo.
    expect(l.equipe.metas).toEqual([150, 188, 225]);
    expect([l.equipe.metaAtual, l.equipe.metasBatidas]).toEqual([150, 0]);
    expect(l.equipe.progresso.map((p) => p.faltam)).toEqual([90, 128, 165]);
    expect(l.equipe.progresso[0].pct).toBeCloseTo(60 / 150);
  });

  it("o filtro de semana não mexe no total da equipe de dezembro", () => {
    expect(agregarLideranca(dezembro, "2026-12", 2, HOJE, timePadrao).equipe.qualificadosMes).toBe(60);
  });

  it("até nov/2026, o total da equipe sai idêntico ao de hoje (Ninja+ e bônus QC de todos, com o pool)", () => {
    const demo = JSON.parse(fs.readFileSync(path.join(process.cwd(), "src/lib/mock/sdr_dashboard.json"), "utf-8")) as SdrDashboardPayload;
    const meses = mesesDisponiveis(demo).filter((m) => m < INICIO_QUALIFICADOS_DO_CARD);
    expect(meses.length).toBeGreaterThan(0);
    for (const mes of meses) {
      const hoje = agregarDashboard(demo, mes, timeDe(mes)).sdrs.reduce((a, s) => a + s.qualificados, 0);
      expect(agregarLideranca(demo, mes, null, HOJE, timeDe(mes)).equipe.qualificadosMes).toBe(hoje);
    }
    // O mesmo caso em novembro: Fátima 33 + Glaucio 36 + Guilherme 4 + Hana 5.
    const novembro: SdrDashboardPayload = {
      ...dezembro,
      por_produto: dezembro.por_produto
        .filter((l) => l.sdr !== "Arthur")
        .map((l) => ({ ...l, data_referencia: l.data_referencia.replace("2026-12", "2026-11") })),
    };
    expect(agregarLideranca(novembro, "2026-11", null, HOJE, timeDe("2026-11")).equipe.qualificadosMes).toBe(33 + 36 + 4 + 5);
  });
});
