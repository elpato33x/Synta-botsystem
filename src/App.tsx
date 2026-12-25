import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { BlazeDeployGuide } from './components/BlazeDeployGuide';
import { CodeAndAuditView } from './components/CodeAndAuditView';
import { DiscordSimulator } from './components/DiscordSimulator';
import { PanelEditor } from './components/PanelEditor';
import {
  BotHardeningOptions,
  DEFAULT_HARDENING_OPTIONS,
  DEFAULT_PANEL_CONFIG,
  DEFAULT_TICKET_OPTIONS,
  PanelConfig,
  TicketOption,
} from './types/bot';
import { generateExportFiles } from './utils/codeGenerator';
import { buildZipBlob } from './utils/zipBuilder';

type TabId = 'simulator' | 'editor' | 'code' | 'deploy';

const STORAGE_KEY = 'syntax_ticket_studio_v1';

function loadSavedState(): {
  config: PanelConfig;
  options: TicketOption[];
  hardening: BotHardeningOptions;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        config: DEFAULT_PANEL_CONFIG,
        options: DEFAULT_TICKET_OPTIONS,
        hardening: DEFAULT_HARDENING_OPTIONS,
      };
    }
    const parsed = JSON.parse(raw);
    return {
      config: { ...DEFAULT_PANEL_CONFIG, ...(parsed.config || {}) },
      options:
        Array.isArray(parsed.options) && parsed.options.length > 0
          ? parsed.options
          : DEFAULT_TICKET_OPTIONS,
      hardening: { ...DEFAULT_HARDENING_OPTIONS, ...(parsed.hardening || {}) },
    };
  } catch {
    return {
      config: DEFAULT_PANEL_CONFIG,
      options: DEFAULT_TICKET_OPTIONS,
      hardening: DEFAULT_HARDENING_OPTIONS,
    };
  }
}

export default function App() {
  const [initial] = useState(loadSavedState);
  const [activeTab, setActiveTab] = useState<TabId>('simulator');
  const [config, setConfig] = useState<PanelConfig>(initial.config);
  const [options, setOptions] = useState<TicketOption[]>(initial.options);
  const [hardening, setHardening] = useState<BotHardeningOptions>(initial.hardening);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ config, options, hardening })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [config, options, hardening]);

  const handleDownloadBundle = () => {
    const files = generateExportFiles(config, options, hardening);
    const blob = buildZipBlob(
      files.map((f) => ({ path: f.path, content: f.content }))
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'syntax-studio-ticket-bot.zip';
    a.click();
    URL.revokeObjectURL(url);
  };

  const navItems: { id: TabId; label: string }[] = [
    { id: 'simulator', label: 'Simulador' },
    { id: 'editor', label: 'Editor' },
    { id: 'code', label: 'Código e Auditoria' },
    { id: 'deploy', label: 'Deploy BlazeHosting' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0E11] text-[#E6EDF3]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-[#242B35] bg-[#0B0E11]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-3.5">
          {/* Zone 1: Single-element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('simulator');
            }}
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Syntax Studio
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`whitespace-nowrap shrink-0 pb-0.5 transition-colors cursor-pointer ${
                    isActive
                      ? 'text-[#59FF4D] border-b border-[#59FF4D]'
                      : 'text-[#94A3B8] hover:text-white border-b border-transparent'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="flex items-center gap-2 rounded-lg bg-[#59FF4D] px-4 py-2 text-xs font-semibold text-[#0A1A09] hover:bg-[#49E03E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Baixar Projeto (.zip)</span>
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-[#242B35] px-6 py-2.5 text-xs font-medium">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive ? 'text-[#59FF4D]' : 'text-[#94A3B8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1360px] flex-1 px-6 py-8">
        <div className="mb-7 flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              Painel de Atendimento Discord
            </h1>
            <p className="mt-1 text-sm text-[#94A3B8] max-w-2xl">
              Teste o fluxo completo de tickets da Syntax Studio, personalize os setores do menu e exporte o projeto TypeScript pronto para a BlazeHosting.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#94A3B8] tabular-nums">
            <span>{options.length} setores configurados</span>
            <span aria-hidden="true">·</span>
            <span>discord.js v14</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#CBD5E1]">{config.embedColor}</span>
          </div>
        </div>

        {activeTab === 'simulator' && (
          <DiscordSimulator
            config={config}
            options={options}
            hardening={hardening}
          />
        )}

        {activeTab === 'editor' && (
          <PanelEditor
            config={config}
            setConfig={setConfig}
            options={options}
            setOptions={setOptions}
          />
        )}

        {activeTab === 'code' && (
          <CodeAndAuditView
            config={config}
            options={options}
            hardening={hardening}
            setHardening={setHardening}
            onDownloadBundle={handleDownloadBundle}
          />
        )}

        {activeTab === 'deploy' && (
          <BlazeDeployGuide config={config} hardening={hardening} />
        )}
      </main>
    </div>
  );
}
