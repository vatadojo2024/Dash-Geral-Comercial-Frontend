import { describe, expect, it } from "vitest";
import { EducacionalError } from "@/lib/educacional/apiEducacional";
import type { PropostaAnalise, SituacaoAnalise } from "@/lib/educacional/contrato";
import { mensagemDoEnvio } from "./AnaliseAula";
import {
  checkpointsInformativos,
  corpoDaDecisao,
  pendenciasDaRevisao,
  pilaresDaProposta,
  podeAplicar,
  lembrarResumos,
  resumoNaTela,
  ROTULO_SITUACAO_ANALISE,
  SEM_DECISOES,
  temDecisaoMarcada,
  podeRefazer,
  quemEQuando,
  rotuloDaAulaDaAnalise,
  situacaoDe,
  textoDaDecisao,
  type Decisoes,
} from "./revisaoAnalise";

// Revisão da análise de aula com IA: o que precisa de decisão, quando aplicar
// fica ativo e o corpo do "decidir" (nota só em "editar").

const pilar = (p: string, sugerida: number | null) => ({
  pilar: p,
  notaAtual: 50,
  notaSugerida: sugerida,
  faixa: null,
  confianca: null,
  justificativa: "",
  evidencias: [],
  avisos: [],
});
const proposta = (over: Partial<PropostaAnalise> = {}): PropostaAnalise => ({
  qualidade: "boa",
  aviso: null,
  resumo: "",
  highlights: [],
  pilares: [pilar("validou", null), pilar("consumiu", 90), pilar("aplicou", 60), pilar("entendeu", 70)],
  checkpoints: [
    { id: "cp-1", situacao: "parece_cumprido", justificativa: "", evidencias: [] },
    { id: "cp-2", situacao: "em_andamento", justificativa: "", evidencias: [] },
  ],
  alertas: [],
  reforcar: [],
  descartes: [],
  ...over,
});

describe("revisão da análise", () => {
  it("pilares na ordem da ficha, sem Consumiu; só os com nota pedem decisão; checkpoint em andamento é informativo", () => {
    const p = proposta();
    expect(pilaresDaProposta(p).map((x) => x.pilar)).toEqual(["entendeu", "aplicou", "validou"]);
    expect(pendenciasDaRevisao(p, SEM_DECISOES)).toEqual(["pilar:entendeu", "pilar:aplicou", "checkpoint:cp-1"]);
    expect(checkpointsInformativos(p).map((c) => c.id)).toEqual(["cp-2"]);
  });

  it("aplicar só com tudo decidido; editar exige nota inteira de 0 a 100", () => {
    const p = proposta();
    const d: Decisoes = { pilares: { entendeu: { decisao: "aprovar" }, aplicou: { decisao: "editar", nota: "" } }, checkpoints: { "cp-1": "rejeitar" } };
    expect(podeAplicar(p, d)).toBe(false);
    for (const ruim of ["101", "6.5", "-1", "abc"]) expect(podeAplicar(p, { ...d, pilares: { ...d.pilares, aplicou: { decisao: "editar", nota: ruim } } })).toBe(false);
    const ok = { ...d, pilares: { ...d.pilares, aplicou: { decisao: "editar" as const, nota: " 65 " } } };
    expect(podeAplicar(p, ok)).toBe(true);
    expect(corpoDaDecisao(p, ok, 7, "  ")).toEqual({
      versao: 7,
      pilares: [
        { pilar: "entendeu", decisao: "aprovar" },
        { pilar: "aplicou", decisao: "editar", nota: 65 },
      ],
      checkpoints: [{ id: "cp-1", decisao: "rejeitar" }],
    });
    expect(corpoDaDecisao(p, ok, 7, " ok ").motivo).toBe("ok");
  });

  it("sem nada a decidir, aplicar fica desligado", () => {
    const p = proposta({ pilares: [pilar("entendeu", null)], checkpoints: [] });
    expect(podeAplicar(p, SEM_DECISOES)).toBe(false);
  });

  it("quem decidiu: o nome que vem ao lado do id; sem nome, 'alguém da equipe' (o id nunca aparece)", () => {
    const base = { id: "a", aula_id: "x", aluno_id: "y", situacao: "decidida" as const, analise: null, descartes: [], prompt_versao: null, modelo: null, erro: null, criada_em: null, concluida_em: null };
    const decidida = { ...base, status: "pronta" as const, decidida_em: "2026-11-16T15:30:00Z", decidida_por: "3f1c0d2e-1111-4a2b-9c3d-123456789abc" };
    expect(textoDaDecisao({ ...decidida, decidida_por_nome: "Mari" })).toBe("Análise decidida por Mari em 16/11/2026, 12:30");
    expect(textoDaDecisao({ ...decidida, decidida_por_nome: null })).toBe("Análise decidida por alguém da equipe em 16/11/2026, 12:30");
    expect(textoDaDecisao({ ...decidida, decidida_por_nome: "  " })).not.toMatch(/3f1c0d2e/);
  });

  it("situação: vale a que o backend manda (inclusive Interrompida); sem ela, lê o status", () => {
    const r = (status: string, decidida = false, situacao: SituacaoAnalise | null = null) =>
      ROTULO_SITUACAO_ANALISE[situacaoDe({ status, decidida, situacao })!];
    expect([r("processando"), r("pronta"), r("pronta", true), r("erro"), r("na_fila_desconhecido")]).toEqual([
      "Analisando",
      "Aguardando decisão",
      "Decidida",
      "Erro",
      "Erro",
    ]);
    // Processando há mais de 30 min: só o backend sabe, e a tela usa o que ele manda.
    expect(r("processando", false, "interrompida")).toBe("Interrompida");
    expect(situacaoDe(null)).toBeNull();
    expect(situacaoDe(undefined)).toBeNull();
    expect([podeRefazer("interrompida"), podeRefazer("erro"), podeRefazer("aguardando_decisao"), podeRefazer(null)]).toEqual([true, true, false, false]);
  });

  it("central: aula com número e data, ou só a data quando o número vem nulo; quem e quando sem id", () => {
    expect(rotuloDaAulaDaAnalise({ numero: 7, data: "2026-11-14" })).toBe("Aula 7 · 14/11/2026");
    expect(rotuloDaAulaDaAnalise({ numero: null, data: "2026-11-14" })).toBe("14/11/2026");
    expect(quemEQuando("Mari", "2026-11-16T15:30:00Z")).toBe("Mari · 16/11/2026, 12:30");
    expect(quemEQuando(null, "2026-11-16T15:30:00Z")).toBe("alguém da equipe · 16/11/2026, 12:30");
  });

  it("chave ausente não mexe no que a tela tem; null diz que a aula não tem análise", () => {
    const pronta = { id: "an-1", status: "pronta", decidida: false, situacao: null };
    let m = lembrarResumos(new Map(), [{ id: "x", analise: pronta }, { id: "y", analise: null }], 1);
    expect([m.get("x")?.resumo, m.get("y")?.resumo, m.has("z")]).toEqual([pronta, null, false]);
    // Resposta sem a chave (calendário, planilha): nada muda.
    m = lembrarResumos(m, [{ id: "x" }, { id: "y" }], 2);
    expect([m.get("x"), m.get("y")]).toEqual([{ resumo: pronta, em: 1 }, { resumo: null, em: 1 }]);
    // Com a chave, vale o novo, inclusive o null.
    m = lembrarResumos(m, [{ id: "x", analise: null }], 3);
    expect(m.get("x")).toEqual({ resumo: null, em: 3 });
  });

  it("vale o mais novo entre o resumo da ficha e a lista da aula já buscada", () => {
    const ficha = { resumo: { id: "an-1", status: "pronta", decidida: false, situacao: null }, em: 10 };
    const analise = { id: "an-2", aula_id: "x", aluno_id: "y", status: "processando" as const, situacao: "analisando" as const, analise: null, descartes: [], prompt_versao: null, modelo: null, erro: null, criada_em: null, concluida_em: null, decidida_em: null, decidida_por: null, decidida_por_nome: null };
    expect(resumoNaTela(ficha, { analises: undefined, em: 0 })).toEqual(ficha.resumo);
    expect(resumoNaTela(ficha, { analises: [analise], em: 20 })).toEqual({ id: "an-2", status: "processando", decidida: false, situacao: "analisando" });
    expect(resumoNaTela(ficha, { analises: [analise], em: 5 })).toEqual(ficha.resumo);
    expect(resumoNaTela(undefined, { analises: undefined, em: 0 })).toBeNull();
  });

  it("mensagens do envio: 503 config_ausente, 413, rede e o texto do 400", () => {
    expect(mensagemDoEnvio(new EducacionalError("x", 503, { error: "config_ausente" }))).toBe("Análise com IA não configurada");
    expect(mensagemDoEnvio(new EducacionalError("x", 413))).toMatch(/passa do limite/);
    expect(mensagemDoEnvio(new EducacionalError("x", 0))).toMatch(/Sem conexão/);
    expect(mensagemDoEnvio(new EducacionalError("x", 400, { error: "validacao", mensagem: "A transcrição tem 10 caracteres, e o mínimo é 200." }))).toBe(
      "A transcrição tem 10 caracteres, e o mínimo é 200.",
    );
  });
});

describe("fechar o modal da revisão por Esc ou clique fora (10/12/2026)", () => {
  it("sem decisão marcada fecha direto; com qualquer pilar ou checkpoint marcado, pede confirmação", () => {
    expect(temDecisaoMarcada(SEM_DECISOES)).toBe(false);
    expect(temDecisaoMarcada({ pilares: { entendeu: { decisao: "rejeitar" } }, checkpoints: {} })).toBe(true);
    expect(temDecisaoMarcada({ pilares: {}, checkpoints: { "cp-1": "aprovar" } })).toBe(true);
    expect(temDecisaoMarcada({ pilares: { aplicou: undefined }, checkpoints: {} })).toBe(false);
  });
});
