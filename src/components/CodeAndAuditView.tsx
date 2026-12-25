import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, ShieldAlert } from 'lucide-react';
import { BotHardeningOptions, PanelConfig, TicketOption } from '../types/bot';
import { generateExportFiles } from '../utils/codeGenerator';

interface CodeAndAuditViewProps {
  config: PanelConfig;
  options: TicketOption[];
  hardening: BotHardeningOptions;
  setHardening: React.Dispatch<React.SetStateAction<BotHardeningOptions>>;
  onDownloadBundle: () => void;
}

interface AuditRuleItem {
  key: keyof BotHardeningOptions;
  title: string;
  severity: 'Correção Recomendada' | 'Melhoria Operacional';
  issue: string;
  solution: string;
}

const AUDIT_ITEMS: AuditRuleItem[] = [
  {
    key: 'sanitizeChannelName',
    title: 'Sanitização do username no nome do canal',
    severity: 'Correção Recomendada',
    issue:
      'No script original, nomes de usuário com pontos ou caracteres especiais (ex.: "alex.dev") podem gerar incompatibilidade ao comparar canais normalizados pelo Discord.',
    solution:
      'Converte o username para slug ASCII seguro (remove acentos, troca pontos/espaços por hífen e limita a 42 caracteres).',
  },
  {
    key: 'fetchGuildChannels',
    title: 'Busca via API (channels.fetch) contra duplicidade',
    severity: 'Correção Recomendada',
    issue:
      'Usar apenas channels.cache pode falhar logo após o bot reiniciar na BlazeHosting, permitindo abrir dois tickets iguais antes do cache aquecer.',
    solution:
      'Executa await interaction.guild.channels.fetch() antes de validar se o usuário já possui canal aberto.',
  },
  {
    key: 'staffOrOwnerCloseCheck',
    title: 'Botões ocultos para membros e controle exclusivo da Staff (/staff)',
    severity: 'Correção Recomendada',
    issue:
      'Exibir botões na mensagem pública do ticket permite que membros visualizem ações administrativas ou tentem fechar o próprio atendimento.',
    solution:
      'A embed pública do ticket é enviada sem nenhum botão. A equipe gerencia via comando /staff (ephemeral) ou pelo canal privado de logs, bloqueando membros em todos os botões.',
  },
  {
    key: 'generateTranscript',
    title: 'Transcrição automática (.txt) antes de excluir',
    severity: 'Melhoria Operacional',
    issue:
      'Quando o canal é deletado após 5 segundos, o histórico da conversa é perdido permanentemente (incluindo pedidos de LGPD ou financeiro).',
    solution:
      'Lê as últimas 100 mensagens e envia um arquivo transcript-<canal>.txt para LOG_CHANNEL_ID antes da exclusão.',
  },
  {
    key: 'registerSlashCommand',
    title: 'Slash Command /painel para republicar sem reiniciar',
    severity: 'Melhoria Operacional',
    issue:
      'Depender apenas de SEND_PANEL=1 exige editar variável e reiniciar o container sempre que quiser reenviar o painel.',
    solution:
      'Registra o comando /painel restrito a Administradores para publicar a embed em qualquer canal com um clique.',
  },
];

export const CodeAndAuditView: React.FC<CodeAndAuditViewProps> = ({
  config,
  options,
  hardening,
  setHardening,
  onDownloadBundle,
}) => {
  const files = useMemo(
    () => generateExportFiles(config, options, hardening),
    [config, options, hardening]
  );

  const [selectedPath, setSelectedPath] = useState<string>('src/index.ts');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeFile = useMemo(
    () => files.find((f) => f.path === selectedPath) || files[0],
    [files, selectedPath]
  );

  const toggleRule = (key: keyof BotHardeningOptions) => {
    setHardening((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(activeFile.content);
    setCopiedPath(activeFile.path);
    window.setTimeout(() => setCopiedPath(null), 1800);
  };

  const handleDownloadSingle = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path.split('/').pop() || 'file.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const codeLines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  return (
    <div className="space-y-8">
      {/* Audit & Hardening Toggles */}
      <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Auditoria do Script Original e Melhorias
            </h2>
            <p className="mt-1 text-sm text-[#94A3B8]">
              Ative ou desative ajustes de produção para aplicá-los automaticamente ao código exportado.
            </p>
          </div>

          <button
            type="button"
            onClick={onDownloadBundle}
            className="flex items-center gap-2 rounded-lg bg-[#59FF4D] px-4 py-2 text-xs font-semibold text-[#0A1A09] hover:bg-[#49E03E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Baixar Projeto Completo (.zip)</span>
          </button>
        </div>

        <div className="divide-y divide-[#242B35] border-t border-[#242B35]">
          {AUDIT_ITEMS.map((item) => {
            const enabled = hardening[item.key];
            return (
              <div
                key={item.key}
                className="flex flex-col md:flex-row md:items-center justify-between gap-4 py-4"
              >
                <div className="space-y-1 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <ShieldAlert
                      className={`h-3.5 w-3.5 ${
                        item.severity === 'Correção Recomendada'
                          ? 'text-[#F59E0B]'
                          : 'text-[#59FF4D]'
                      }`}
                    />
                    <span className="font-display text-sm font-semibold text-white">
                      {item.title}
                    </span>
                    <span className="text-[#64748B]">·</span>
                    <span
                      className={
                        item.severity === 'Correção Recomendada'
                          ? 'text-[#FBBF24]'
                          : 'text-[#94A3B8]'
                      }
                    >
                      {item.severity}
                    </span>
                  </div>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    <strong className="text-[#CBD5E1] font-medium">Diagnóstico:</strong>{' '}
                    {item.issue}
                  </p>
                  <p className="text-xs text-[#94A3B8] leading-relaxed">
                    <strong className="text-[#CBD5E1] font-medium">Solução aplicada:</strong>{' '}
                    {item.solution}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => toggleRule(item.key)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    enabled
                      ? 'bg-[#59FF4D]/15 text-[#59FF4D] border border-[#59FF4D]/40 hover:bg-[#59FF4D]/25'
                      : 'bg-[#0B0E11] text-[#94A3B8] border border-[#242B35] hover:text-white'
                  }`}
                >
                  {enabled ? 'Ativado no Código' : 'Ativar Melhoria'}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Code Viewer with File Tabs */}
      <section className="overflow-hidden rounded-xl border border-[#242B35] bg-[#12161C]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242B35] px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {files.map((file) => {
              const active = file.path === activeFile.path;
              return (
                <button
                  key={file.path}
                  type="button"
                  onClick={() => setSelectedPath(file.path)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1E2530] text-[#59FF4D] border border-[#323C4A]'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  <FileCode2 className="h-3.5 w-3.5" />
                  <span>{file.path}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSingle}
              className="flex items-center gap-1.5 rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#3A4556] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Salvar Arquivo</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-1.5 text-xs font-medium text-white hover:border-[#59FF4D]/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#59FF4D]" />
                  <span className="text-[#59FF4D]">Copiado</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copiar Código</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between border-b border-[#242B35] bg-[#0E1217] px-5 py-2 text-xs text-[#94A3B8]">
          <span>{activeFile.description}</span>
          <span className="font-mono tabular-nums">{codeLines.length} linhas</span>
        </div>

        <div className="max-h-[560px] overflow-auto bg-[#0B0E11] p-4">
          <table className="w-full border-collapse font-mono text-xs leading-6">
            <tbody>
              {codeLines.map((line, i) => (
                <tr key={i} className="hover:bg-[#141920]">
                  <td className="w-12 select-none pr-4 text-right text-[#4B5563] tabular-nums">
                    {i + 1}
                  </td>
                  <td className="whitespace-pre text-[#E6EDF3]">{line || ' '}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
