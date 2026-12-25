import React from 'react';
import { ArrowDown, ArrowUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_PANEL_CONFIG,
  DEFAULT_TICKET_OPTIONS,
  GENERATED_BANNER_ASSET,
  GENERATED_LOGO_ASSET,
  PanelConfig,
  TicketOption,
} from '../types/bot';

interface PanelEditorProps {
  config: PanelConfig;
  setConfig: React.Dispatch<React.SetStateAction<PanelConfig>>;
  options: TicketOption[];
  setOptions: React.Dispatch<React.SetStateAction<TicketOption[]>>;
}

const COLOR_PRESETS = [
  { label: 'Syntax Lime', hex: '#59FF4D' },
  { label: 'Discord Blurple', hex: '#5865F2' },
  { label: 'Emerald', hex: '#10B981' },
  { label: 'Amber', hex: '#F59E0B' },
  { label: 'Crimson', hex: '#EF4444' },
];

export const PanelEditor: React.FC<PanelEditorProps> = ({
  config,
  setConfig,
  options,
  setOptions,
}) => {
  const updateConfig = <K extends keyof PanelConfig>(key: K, value: PanelConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const updateOption = (id: string, patch: Partial<TicketOption>) => {
    setOptions((prev) => prev.map((opt) => (opt.id === id ? { ...opt, ...patch } : opt)));
  };

  const moveOption = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= options.length) return;
    setOptions((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  };

  const removeOption = (id: string) => {
    if (options.length <= 1) return;
    setOptions((prev) => prev.filter((opt) => opt.id !== id));
  };

  const addOption = () => {
    if (options.length >= 25) return;
    const index = options.length + 1;
    setOptions((prev) => [
      ...prev,
      {
        id: `opt-${Date.now()}`,
        label: `Novo Setor ${index}`,
        description: 'Descreva o tipo de atendimento deste setor',
        value: `setor_${index}`,
        emoji: '📩',
        prefix: `setor-${index}`,
      },
    ]);
  };

  const handleResetDefaults = () => {
    setConfig(DEFAULT_PANEL_CONFIG);
    setOptions(DEFAULT_TICKET_OPTIONS);
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#242B35] pb-5">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">
            Editor do Painel e Setores
          </h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Todas as alterações refletem imediatamente no Simulador do Discord e no código gerado.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetDefaults}
          className="flex items-center gap-2 rounded-lg border border-[#242B35] bg-[#12161C] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:border-[#3A4556] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restaurar Padrão Syntax Studio</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Embed & Brand Configuration */}
        <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Aparência da Embed Principal
            </h3>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Conteúdo exibido no canal público de abertura de tickets.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Nome do Estúdio / Bot</span>
              <input
                type="text"
                value={config.brandName}
                onChange={(e) => updateConfig('brandName', e.target.value)}
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Cor da Embed (Hex)</span>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={config.embedColor}
                  onChange={(e) => updateConfig('embedColor', e.target.value.toUpperCase())}
                  className="h-9 w-11 cursor-pointer rounded border border-[#242B35] bg-[#0B0E11] p-0.5"
                />
                <input
                  type="text"
                  value={config.embedColor}
                  onChange={(e) => updateConfig('embedColor', e.target.value)}
                  className="flex-1 rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 font-mono text-sm text-white focus:border-[#59FF4D] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() => updateConfig('embedColor', preset.hex)}
                    className="flex items-center gap-1.5 text-[11px] text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </label>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#CBD5E1]">Título do Painel</span>
            <input
              type="text"
              value={config.panelTitle}
              onChange={(e) => updateConfig('panelTitle', e.target.value)}
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#CBD5E1]">
              Descrição (suporta **negrito** do Discord)
            </span>
            <textarea
              rows={3}
              value={config.panelDescription}
              onChange={(e) => updateConfig('panelDescription', e.target.value)}
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Texto do Rodapé</span>
              <input
                type="text"
                value={config.panelFooter}
                onChange={(e) => updateConfig('panelFooter', e.target.value)}
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Placeholder do Dropdown</span>
              <input
                type="text"
                value={config.selectPlaceholder}
                onChange={(e) => updateConfig('selectPlaceholder', e.target.value)}
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
              />
            </label>
          </div>
        </section>

        {/* Assets & Ticket Behavior */}
        <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Identidade Visual e Fluxo Interno
            </h3>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Configure logo hexagonal, banner TICKET SUPPORT e o checklist de boas-vindas.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#CBD5E1]">Logo Hexagonal</span>
                <label className="flex items-center gap-1.5 text-xs text-[#94A3B8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.useBuiltInLogo}
                    onChange={(e) => updateConfig('useBuiltInLogo', e.target.checked)}
                    className="accent-[#59FF4D]"
                  />
                  <span>Usar asset gerado</span>
                </label>
              </div>

              {config.useBuiltInLogo ? (
                <div className="flex items-center gap-3 rounded-lg border border-[#242B35] bg-[#0B0E11] p-2.5">
                  <img
                    src={GENERATED_LOGO_ASSET}
                    alt="Logo Hexagonal Syntax Studio"
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 rounded object-cover"
                  />
                  <div className="text-xs text-[#94A3B8]">
                    Logo hexagonal verde pronta para preview. No deploy, hospede e cole a URL no <code className="text-[#CBD5E1]">LOGO_URL</code>.
                  </div>
                </div>
              ) : (
                <input
                  type="url"
                  placeholder="https://cdn.discordapp.com/.../logo.png"
                  value={config.customLogoUrl}
                  onChange={(e) => updateConfig('customLogoUrl', e.target.value)}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#59FF4D] focus:outline-none"
                />
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#CBD5E1]">Banner TICKET SUPPORT</span>
                <label className="flex items-center gap-1.5 text-xs text-[#94A3B8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.useBuiltInBanner}
                    onChange={(e) => updateConfig('useBuiltInBanner', e.target.checked)}
                    className="accent-[#59FF4D]"
                  />
                  <span>Usar asset gerado</span>
                </label>
              </div>

              {config.useBuiltInBanner ? (
                <div className="flex items-center gap-3 rounded-lg border border-[#242B35] bg-[#0B0E11] p-2.5">
                  <img
                    src={GENERATED_BANNER_ASSET}
                    alt="Banner Ticket Support"
                    referrerPolicy="no-referrer"
                    className="h-11 w-16 rounded object-cover"
                  />
                  <div className="text-xs text-[#94A3B8]">
                    Banner 16:9 gerado. Para uso no Discord, informe o link público em <code className="text-[#CBD5E1]">BANNER_URL</code>.
                  </div>
                </div>
              ) : (
                <input
                  type="url"
                  placeholder="https://cdn.discordapp.com/.../banner.png"
                  value={config.customBannerUrl}
                  onChange={(e) => updateConfig('customBannerUrl', e.target.value)}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#59FF4D] focus:outline-none"
                />
              )}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#CBD5E1]">
              Itens do Checklist Inicial (1 por linha)
            </span>
            <textarea
              rows={3}
              value={config.welcomeChecklist.join('\n')}
              onChange={(e) => updateConfig('welcomeChecklist', e.target.value.split('\n'))}
              className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Cargo da Equipe</span>
              <input
                type="text"
                value={config.staffRoleName}
                onChange={(e) => updateConfig('staffRoleName', e.target.value)}
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Texto Botão Fechar</span>
              <input
                type="text"
                value={config.closeButtonLabel}
                onChange={(e) => updateConfig('closeButtonLabel', e.target.value)}
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">Atraso Exclusão (seg)</span>
              <input
                type="number"
                min={2}
                max={30}
                value={config.closeCountdownSeconds}
                onChange={(e) =>
                  updateConfig(
                    'closeCountdownSeconds',
                    Math.min(30, Math.max(2, Number(e.target.value) || 5))
                  )
                }
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 font-mono text-sm text-white tabular-nums focus:border-[#59FF4D] focus:outline-none"
              />
            </label>
          </div>
        </section>
      </div>

      {/* Sectors Table / List Editor */}
      <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Setores do Menu Dropdown ({options.length}/25)
            </h3>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              O Discord permite até 25 opções em um StringSelectMenu. Cada setor cria canais com seu prefixo.
            </p>
          </div>

          <button
            type="button"
            onClick={addOption}
            disabled={options.length >= 25}
            className="flex items-center gap-1.5 rounded-lg bg-[#59FF4D] px-3.5 py-2 text-xs font-semibold text-[#0A1A09] hover:bg-[#49E03E] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar Setor</span>
          </button>
        </div>

        <div className="divide-y divide-[#242B35] border-t border-[#242B35]">
          {options.map((opt, idx) => (
            <div
              key={opt.id}
              className="grid grid-cols-1 lg:grid-cols-[72px_1.2fr_1.8fr_140px_140px_104px] gap-3 py-4 items-center"
            >
              <div>
                <label className="block text-[11px] text-[#94A3B8] mb-1">Emoji</label>
                <input
                  type="text"
                  value={opt.emoji}
                  onChange={(e) => updateOption(opt.id, { emoji: e.target.value })}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-2.5 py-2 text-center text-sm text-white focus:border-[#59FF4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94A3B8] mb-1">Título (Label)</label>
                <input
                  type="text"
                  value={opt.label}
                  onChange={(e) => updateOption(opt.id, { label: e.target.value })}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94A3B8] mb-1">Descrição</label>
                <input
                  type="text"
                  value={opt.description}
                  onChange={(e) => updateOption(opt.id, { description: e.target.value })}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 text-sm text-white focus:border-[#59FF4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94A3B8] mb-1">Valor Interno</label>
                <input
                  type="text"
                  value={opt.value}
                  onChange={(e) => updateOption(opt.id, { value: e.target.value })}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 font-mono text-xs text-white focus:border-[#59FF4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] text-[#94A3B8] mb-1">Prefixo do Canal</label>
                <input
                  type="text"
                  value={opt.prefix}
                  onChange={(e) => updateOption(opt.id, { prefix: e.target.value })}
                  className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 font-mono text-xs text-white focus:border-[#59FF4D] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-1 pt-4 lg:pt-5">
                <button
                  type="button"
                  onClick={() => moveOption(idx, -1)}
                  disabled={idx === 0}
                  aria-label="Mover para cima"
                  className="rounded-lg border border-[#242B35] bg-[#0B0E11] p-2 text-[#94A3B8] hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveOption(idx, 1)}
                  disabled={idx === options.length - 1}
                  aria-label="Mover para baixo"
                  className="rounded-lg border border-[#242B35] bg-[#0B0E11] p-2 text-[#94A3B8] hover:text-white disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => removeOption(opt.id)}
                  disabled={options.length <= 1}
                  aria-label="Remover setor"
                  className="rounded-lg border border-[#242B35] bg-[#0B0E11] p-2 text-[#94A3B8] hover:text-[#F87171] disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
