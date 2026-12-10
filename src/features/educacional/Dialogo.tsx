"use client";

import { useCallback, useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils/cn";

// ---------------------------------------------------------------------------
// Diálogo do módulo (mesmo visual do modal "Nova intervenção" da Fase 1): fundo
// escuro, foco no primeiro campo. Vai para o <body> (portal): dentro de um Card
// com vidro (backdrop-filter), `fixed` ficaria preso ao card.
//
// Altura (10/12/2026): a caixa nunca passa de 90% da tela. Cabeçalho e rodapé
// ficam sempre visíveis e só o corpo rola (o `min-h-0` é o que deixa o corpo
// encolher e rolar dentro do flex). Com conteúdo curto, a caixa fica do tamanho
// dele. Enquanto aberto, a página de fundo não rola.
//
// Esc e clique fora fecham. Com `confirmarAoFechar` (ex.: decisão marcada e não
// aplicada), os dois pedem confirmação antes; o X e os botões do rodapé não.
// ---------------------------------------------------------------------------

export const CAMPO =
  "h-9 w-full rounded-lg border border-borda bg-painel-claro px-2 text-sm text-texto focus:border-azul/50";

export function Dialogo({
  aberto,
  titulo,
  subtitulo,
  onFechar,
  onEnviar,
  children,
  rodape,
  largura = "max-w-lg",
  confirmarAoFechar,
}: {
  aberto: boolean;
  titulo: string;
  subtitulo?: ReactNode;
  onFechar: () => void;
  onEnviar?: () => void;
  children: ReactNode;
  rodape: ReactNode;
  largura?: string;
  /** Pergunta feita antes de fechar por Esc ou clique fora; sem ela, fecha direto. */
  confirmarAoFechar?: string | null;
}) {
  const id = useId();
  const caixa = useRef<HTMLFormElement>(null);

  // Esc e clique fora: fecham, mas perguntam antes se houver o que perder.
  const fecharDeFora = useCallback(() => {
    if (confirmarAoFechar && !window.confirm(confirmarAoFechar)) return;
    onFechar();
  }, [confirmarAoFechar, onFechar]);

  // A página de fundo não rola enquanto o diálogo está aberto (volta como estava).
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = antes;
    };
  }, [aberto]);

  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fecharDeFora();
    document.addEventListener("keydown", esc);
    const t = setTimeout(() => {
      // Sem rolar: se o primeiro campo fica no fim de um corpo longo (a observação
      // da análise com IA), o diálogo abre no topo mesmo assim.
      caixa.current?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea")?.focus({ preventScroll: true });
    }, 0);
    return () => {
      document.removeEventListener("keydown", esc);
      clearTimeout(t);
    };
  }, [aberto, fecharDeFora]);

  if (!aberto || typeof document === "undefined") return null;

  function enviar(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation(); // no portal, o evento ainda sobe pela árvore do React
    onEnviar?.();
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-titulo`}
    >
      <div className="absolute inset-0 bg-black/60" onClick={fecharDeFora} aria-hidden />
      <form
        ref={caixa}
        onSubmit={enviar}
        noValidate
        className={cn(
          "modal-surface modal-border relative flex max-h-[90vh] w-full flex-col overflow-hidden rounded-modal shadow-layered",
          largura,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pb-4 pt-6">
          <div className="min-w-0">
            <h2 id={`${id}-titulo`} className="font-jakarta text-xl font-semibold tracking-tight text-texto">
              {titulo}
            </h2>
            {subtitulo && <div className="mt-0.5 text-sm text-texto-sec">{subtitulo}</div>}
          </div>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="icon-button shrink-0">
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-6 pb-6 pt-1">{children}</div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-white/10 px-6 py-4">{rodape}</div>
      </form>
    </div>,
    document.body,
  );
}

export function Campo({
  id,
  rotulo,
  obrigatorio = false,
  erro,
  dica,
  children,
}: {
  id: string;
  rotulo: string;
  obrigatorio?: boolean;
  erro?: string;
  dica?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-xs font-medium text-texto-sec">
        {rotulo}
        {obrigatorio && <span className="text-erro"> *</span>}
      </label>
      {children}
      {dica && !erro && <p className="text-xs text-texto-sec">{dica}</p>}
      {erro && (
        <p className="text-xs text-erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  );
}

export function ErroDoEnvio({ texto }: { texto?: string | null }) {
  if (!texto) return null;
  return (
    <p className="rounded-lg border border-erro-forte/30 bg-erro-forte/10 px-3 py-2 text-sm text-erro" role="alert">
      {texto}
    </p>
  );
}
