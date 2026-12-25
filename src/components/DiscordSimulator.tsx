import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FileText,
  Hash,
  Lock,
  RotateCcw,
  Send,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  BotHardeningOptions,
  GENERATED_BANNER_ASSET,
  GENERATED_LOGO_ASSET,
  PanelConfig,
  SimulatedChannel,
  SimulatedMessage,
  TicketOption,
} from '../types/bot';
import { sanitizeDiscordSlug } from '../utils/codeGenerator';

interface DiscordSimulatorProps {
  config: PanelConfig;
  options: TicketOption[];
  hardening: BotHardeningOptions;
}

type PersonaKey = 'client' | 'visitor' | 'staff';

const PERSONAS: Record<
  PersonaKey,
  { id: string; username: string; displayName: string; roleLabel: string; isStaff: boolean }
> = {
  client: {
    id: '918273645',
    username: 'alex.dev',
    displayName: 'Alex Costa',
    roleLabel: 'Cliente',
    isStaff: false,
  },
  visitor: {
    id: '554433221',
    username: 'bruno_m',
    displayName: 'Bruno Mendes',
    roleLabel: 'Outro Membro',
    isStaff: false,
  },
  staff: {
    id: '102938475',
    username: 'marina.staff',
    displayName: 'Marina Silva',
    roleLabel: 'Equipe Atendimento',
    isStaff: true,
  },
};

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, idx) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return (
              <strong key={idx} className="font-semibold text-white">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

function nowTimeLabel(): string {
  const d = new Date();
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export const DiscordSimulator: React.FC<DiscordSimulatorProps> = ({
  config,
  options,
  hardening,
}) => {
  const [activeView, setActiveView] = useState<'panel' | 'logs' | string>('panel');
  const [persona, setPersona] = useState<PersonaKey>('client');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [ephemeralNotice, setEphemeralNotice] = useState<{
    text: string;
    targetChannelId?: string;
    tone: 'success' | 'warning' | 'error';
  } | null>(null);
  const [tickets, setTickets] = useState<SimulatedChannel[]>([]);
  const [transcriptLogs, setTranscriptLogs] = useState<
    { id: string; channelName: string; closedBy: string; timestamp: string; lines: string[] }[]
  >([]);
  const [draftMessage, setDraftMessage] = useState('');
  const [logoError, setLogoError] = useState(false);
  const [bannerError, setBannerError] = useState(false);

  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeLogoSrc = config.useBuiltInLogo
    ? GENERATED_LOGO_ASSET
    : config.customLogoUrl.trim();
  const activeBannerSrc = config.useBuiltInBanner
    ? GENERATED_BANNER_ASSET
    : config.customBannerUrl.trim();

  useEffect(() => {
    setLogoError(false);
  }, [activeLogoSrc]);

  useEffect(() => {
    setBannerError(false);
  }, [activeBannerSrc]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Countdown tick for closing channels
  useEffect(() => {
    const hasClosing = tickets.some((t) => t.closingIn !== null);
    if (!hasClosing) return;

    const timer = window.setInterval(() => {
      setTickets((prev) => {
        const next: SimulatedChannel[] = [];
        for (const ch of prev) {
          if (ch.closingIn === null) {
            next.push(ch);
            continue;
          }
          if (ch.closingIn <= 1) {
            if (activeView === ch.id) {
              setActiveView('panel');
            }
            continue;
          }
          next.push({ ...ch, closingIn: ch.closingIn - 1 });
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [tickets, activeView]);

  const currentTicket = useMemo(
    () => tickets.find((t) => t.id === activeView) || null,
    [tickets, activeView]
  );

  const currentUser = PERSONAS[persona];

  const handleSelectOption = (opt: TicketOption) => {
    setDropdownOpen(false);
    const slugUser = hardening.sanitizeChannelName
      ? sanitizeDiscordSlug(currentUser.username)
      : currentUser.username.toLowerCase();
    const channelName = `${opt.prefix}-${slugUser}`;

    const existing = tickets.find((t) => t.name === channelName);
    if (existing) {
      setEphemeralNotice({
        text: `Você já possui um atendimento aberto em #${existing.name}.`,
        targetChannelId: existing.id,
        tone: 'warning',
      });
      return;
    }

    const checklistLines = config.welcomeChecklist
      .filter((item) => item.trim().length > 0)
      .map((item) => `• ${item.trim()}`)
      .join('\n');

    const newId = `ticket-${Date.now()}`;
    const newChannel: SimulatedChannel = {
      id: newId,
      name: channelName,
      optionValue: opt.value,
      optionLabel: opt.label,
      optionEmoji: opt.emoji,
      openedBy: currentUser.id,
      openedAt: nowTimeLabel(),
      closingIn: null,
      messages: [
        {
          id: `msg-${Date.now()}`,
          authorName: `${config.brandName} Bot`,
          authorRole: 'bot',
          timestamp: `Hoje às ${nowTimeLabel()}`,
          content: `@${currentUser.username} | @${config.staffRoleName}`,
          embed: {
            color: config.embedColor,
            title: `${opt.emoji} ${opt.label.toUpperCase()}`,
            description: `Olá @${currentUser.username}, seu atendimento foi aberto com sucesso.\n\n**Para agilizar, informe:**\n${checklistLines}\n\nNossa equipe (@${config.staffRoleName}) irá responder em breve.`,
            footer: `${config.brandName} • Atendimento Privado`,
            showThumbnail: Boolean(activeLogoSrc),
            showCloseButton: true,
          },
        },
      ],
    };

    setTickets((prev) => [...prev, newChannel]);
    setEphemeralNotice({
      text: `Seu ticket foi aberto em #${channelName}`,
      targetChannelId: newId,
      tone: 'success',
    });
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draftMessage.trim();
    if (!text || !currentTicket || currentTicket.closingIn !== null) return;

    const newMsg: SimulatedMessage = {
      id: `msg-${Date.now()}`,
      authorName: currentUser.displayName,
      authorRole: currentUser.isStaff ? 'staff' : 'client',
      timestamp: `Hoje às ${nowTimeLabel()}`,
      content: text,
    };

    setTickets((prev) =>
      prev.map((ch) =>
        ch.id === currentTicket.id ? { ...ch, messages: [...ch.messages, newMsg] } : ch
      )
    );
    setDraftMessage('');
  };

  const handleCloseTicket = (channel: SimulatedChannel) => {
    if (channel.closingIn !== null) return;

    if (
      hardening.staffOrOwnerCloseCheck &&
      !currentUser.isStaff &&
      channel.openedBy !== currentUser.id
    ) {
      const deniedMsg: SimulatedMessage = {
        id: `msg-deny-${Date.now()}`,
        authorName: `${config.brandName} Bot`,
        authorRole: 'bot',
        timestamp: `Apenas você vê isso • ${nowTimeLabel()}`,
        content:
          'Apenas o autor do ticket ou a equipe de atendimento pode encerrar este canal.',
      };
      setTickets((prev) =>
        prev.map((ch) =>
          ch.id === channel.id ? { ...ch, messages: [...ch.messages, deniedMsg] } : ch
        )
      );
      return;
    }

    if (hardening.generateTranscript) {
      const lines = channel.messages.map(
        (m) => `[${m.timestamp}] ${m.authorName}: ${m.content || m.embed?.title || ''}`
      );
      setTranscriptLogs((prev) => [
        {
          id: `log-${Date.now()}`,
          channelName: channel.name,
          closedBy: currentUser.username,
          timestamp: nowTimeLabel(),
          lines,
        },
        ...prev,
      ]);
    }

    const closingMsg: SimulatedMessage = {
      id: `msg-close-${Date.now()}`,
      authorName: `${config.brandName} Bot`,
      authorRole: 'bot',
      timestamp: `Hoje às ${nowTimeLabel()}`,
      content: `🔒 Encerrando atendimento e excluindo este canal em ${config.closeCountdownSeconds} segundos...`,
    };

    setTickets((prev) =>
      prev.map((ch) =>
        ch.id === channel.id
          ? {
              ...ch,
              closingIn: config.closeCountdownSeconds,
              messages: [...ch.messages, closingMsg],
            }
          : ch
      )
    );
  };

  const handleResetSimulator = () => {
    setTickets([]);
    setTranscriptLogs([]);
    setEphemeralNotice(null);
    setActiveView('panel');
    setDropdownOpen(false);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Simulator Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#242B35] bg-[#12161C] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-medium text-[#94A3B8]">Simular como:</span>
          <div className="flex items-center gap-1 rounded-lg bg-[#0B0E11] p-1 border border-[#242B35]">
            {(Object.keys(PERSONAS) as PersonaKey[]).map((key) => {
              const p = PERSONAS[key];
              const active = persona === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPersona(key)}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1E2530] text-white border border-[#323C4A]'
                      : 'text-[#94A3B8] hover:text-white border border-transparent'
                  }`}
                >
                  {p.isStaff ? (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#59FF4D]" />
                  ) : (
                    <User className="h-3.5 w-3.5 text-[#94A3B8]" />
                  )}
                  <span>{p.displayName}</span>
                  <span className="text-[#64748B]">·</span>
                  <span className="text-[#94A3B8]">{p.roleLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className="text-xs text-[#94A3B8] tabular-nums">
            Tickets abertos: <span className="font-mono text-white">{tickets.length}</span>
          </div>
          <button
            type="button"
            onClick={handleResetSimulator}
            className="flex items-center gap-1.5 rounded-lg border border-[#242B35] bg-[#171C24] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-[#3A4556] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Limpar Simulação</span>
          </button>
        </div>
      </div>

      {/* Authentic Discord Client Frame */}
      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] overflow-hidden rounded-xl border border-[#242B35] bg-[#313338] min-h-[640px]">
        {/* Discord Channels Sidebar */}
        <aside className="flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#1E1F22] bg-[#2B2D31]">
          <div>
            {/* Guild Header */}
            <div className="flex items-center justify-between border-b border-[#1E1F22] px-4 py-3.5">
              <span className="font-display text-sm font-semibold text-white truncate">
                {config.brandName}
              </span>
              <span className="text-[11px] font-mono text-[#949BA4] tabular-nums">
                Discord Sim
              </span>
            </div>

            {/* Public Ticket Channel */}
            <div className="px-2 pt-4">
              <div className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-[#949BA4] uppercase">
                Atendimento
              </div>
              <button
                type="button"
                onClick={() => setActiveView('panel')}
                className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer ${
                  activeView === 'panel'
                    ? 'bg-[#404249] text-white font-medium'
                    : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                }`}
              >
                <Hash className="h-4 w-4 shrink-0 text-[#80848E]" />
                <span className="truncate">{config.ticketChannelName}</span>
              </button>
            </div>

            {/* Dynamic Private Tickets Category */}
            <div className="px-2 pt-5">
              <div className="flex items-center justify-between px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-[#949BA4] uppercase">
                <span className="truncate">{config.ticketCategoryName}</span>
                <span className="font-mono tabular-nums text-[10px]">{tickets.length}</span>
              </div>

              {tickets.length === 0 ? (
                <div className="px-2.5 py-2 text-xs text-[#80848E]">
                  Nenhum canal aberto. Selecione um setor no painel para criar.
                </div>
              ) : (
                <div className="flex flex-col gap-0.5">
                  {tickets.map((t) => {
                    const isSelected = activeView === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setActiveView(t.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#404249] text-white font-medium'
                            : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Lock className="h-3.5 w-3.5 shrink-0 text-[#80848E]" />
                          <span className="truncate">{t.name}</span>
                        </div>
                        {t.closingIn !== null && (
                          <span className="font-mono text-[11px] text-[#F23F43] tabular-nums shrink-0">
                            {t.closingIn}s
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Optional Transcript Logs Channel */}
            {hardening.generateTranscript && (
              <div className="px-2 pt-5">
                <div className="px-2 pb-1.5 text-[11px] font-semibold tracking-wide text-[#949BA4] uppercase">
                  Auditoria
                </div>
                <button
                  type="button"
                  onClick={() => setActiveView('logs')}
                  className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm transition-colors cursor-pointer ${
                    activeView === 'logs'
                      ? 'bg-[#404249] text-white font-medium'
                      : 'text-[#949BA4] hover:bg-[#35373C] hover:text-[#DBDEE1]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="h-4 w-4 shrink-0 text-[#80848E]" />
                    <span className="truncate">logs-tickets</span>
                  </div>
                  {transcriptLogs.length > 0 && (
                    <span className="font-mono text-[11px] text-[#DBDEE1] tabular-nums">
                      {transcriptLogs.length}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Discord Bottom User Bar */}
          <div className="flex items-center justify-between border-t border-[#1E1F22] bg-[#232428] px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  currentUser.isStaff
                    ? 'bg-[#59FF4D] text-[#0A1A09]'
                    : 'bg-[#5865F2] text-white'
                }`}
              >
                {currentUser.displayName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">
                  {currentUser.displayName}
                </div>
                <div className="text-[11px] text-[#949BA4] truncate">
                  @{currentUser.username}
                </div>
              </div>
            </div>
            <span className="text-[10px] font-mono text-[#949BA4] shrink-0">
              {currentUser.isStaff ? 'STAFF' : 'MEMBRO'}
            </span>
          </div>
        </aside>

        {/* Discord Main Channel Area */}
        <div className="flex flex-col justify-between bg-[#313338]">
          {/* Channel Top Header */}
          <div className="flex items-center justify-between border-b border-[#1E1F22] px-5 py-3">
            <div className="flex items-center gap-2 min-w-0">
              {activeView === 'panel' ? (
                <Hash className="h-5 w-5 text-[#80848E] shrink-0" />
              ) : activeView === 'logs' ? (
                <FileText className="h-5 w-5 text-[#80848E] shrink-0" />
              ) : (
                <Lock className="h-4 w-4 text-[#80848E] shrink-0" />
              )}
              <span className="text-sm font-semibold text-white truncate">
                {activeView === 'panel'
                  ? config.ticketChannelName
                  : activeView === 'logs'
                  ? 'logs-tickets'
                  : currentTicket?.name}
              </span>
              {currentTicket && (
                <span className="hidden sm:inline text-xs text-[#949BA4] truncate">
                  · {currentTicket.optionLabel}
                </span>
              )}
            </div>

            {currentTicket && (
              <button
                type="button"
                onClick={() => handleCloseTicket(currentTicket)}
                disabled={currentTicket.closingIn !== null}
                className="flex items-center gap-1.5 rounded bg-[#DA373C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#A12828] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>
                  {currentTicket.closingIn !== null
                    ? `Excluindo em ${currentTicket.closingIn}s`
                    : config.closeButtonLabel}
                </span>
              </button>
            )}
          </div>

          {/* Messages Viewport */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {activeView === 'panel' && (
              <div className="flex items-start gap-4">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-[#111317] border border-[#242B35]">
                  {activeLogoSrc && !logoError ? (
                    <img
                      src={activeLogoSrc}
                      alt={config.brandName}
                      referrerPolicy="no-referrer"
                      onError={() => setLogoError(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs font-bold text-[#59FF4D]">
                      SX
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0 max-w-[540px]">
                  {/* Bot Author Header */}
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="text-[15px] font-medium text-white">
                      {config.brandName}
                    </span>
                    <span className="rounded bg-[#5865F2] px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none">
                      APP
                    </span>
                    <span className="text-xs text-[#949BA4]">Hoje às 14:30</span>
                  </div>

                  {/* Authentic Discord Embed */}
                  <div
                    className="rounded bg-[#2B2D31] p-4 border-l-4"
                    style={{ borderLeftColor: config.embedColor }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="text-[15px] font-bold text-white mb-2">
                          {config.panelTitle}
                        </h3>
                        <p className="text-[13.5px] leading-relaxed text-[#DBDEE1]">
                          {renderFormattedText(config.panelDescription)}
                        </p>
                      </div>

                      {activeLogoSrc && (
                        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#111317] border border-white/10">
                          {!logoError ? (
                            <img
                              src={activeLogoSrc}
                              alt="Logo do Painel"
                              referrerPolicy="no-referrer"
                              onError={() => setLogoError(true)}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-xs font-mono text-[#59FF4D]">
                              LOGO
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Embed Banner Image */}
                    {activeBannerSrc && (
                      <div className="mt-3.5 overflow-hidden rounded-md border border-white/5 bg-[#181A1F]">
                        {!bannerError ? (
                          <img
                            src={activeBannerSrc}
                            alt="Banner Ticket Support"
                            referrerPolicy="no-referrer"
                            onError={() => setBannerError(true)}
                            className="w-full aspect-video object-cover"
                          />
                        ) : (
                          <div className="flex aspect-video w-full flex-col items-center justify-center gap-1 bg-[#14171D] text-center p-4">
                            <span className="font-display text-sm font-semibold tracking-wider text-white">
                              TICKET SUPPORT
                            </span>
                            <span className="text-xs text-[#949BA4]">
                              Pré-visualização indisponível para esta URL
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="mt-3 text-[11.5px] text-[#949BA4]">
                      {config.panelFooter}
                    </div>
                  </div>

                  {/* Interactive Discord StringSelectMenu */}
                  <div className="relative mt-2.5" ref={dropdownRef}>
                    <button
                      type="button"
                      onClick={() => setDropdownOpen((o) => !o)}
                      className="flex w-full items-center justify-between rounded bg-[#1E1F22] border border-[#111214] px-3.5 py-2.5 text-sm text-[#949BA4] hover:border-[#3F4147] transition-colors cursor-pointer"
                    >
                      <span className="truncate">{config.selectPlaceholder}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 transition-transform ${
                          dropdownOpen ? 'rotate-180 text-white' : ''
                        }`}
                      />
                    </button>

                    {dropdownOpen && (
                      <div className="absolute left-0 right-0 z-20 mt-1.5 max-h-72 overflow-y-auto rounded-md border border-[#1E1F22] bg-[#2B2D31] p-1.5 shadow-xl">
                        {options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleSelectOption(opt)}
                            className="flex w-full items-start gap-3 rounded px-2.5 py-2 text-left hover:bg-[#35373C] transition-colors cursor-pointer"
                          >
                            <span className="text-lg leading-none mt-0.5">{opt.emoji}</span>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-medium text-white truncate">
                                {opt.label}
                              </div>
                              <div className="text-xs text-[#B5BAC1] line-clamp-1">
                                {opt.description}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Ephemeral Reply Simulation */}
                  {ephemeralNotice && (
                    <div className="mt-3 rounded bg-[#36393F] border border-[#4E5058]/50 px-3.5 py-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs text-[#DBDEE1]">
                          <span
                            className={
                              ephemeralNotice.tone === 'success'
                                ? 'text-[#59FF4D] font-medium'
                                : 'text-[#F0B232] font-medium'
                            }
                          >
                            {ephemeralNotice.text}
                          </span>
                          <span className="ml-2 text-[#949BA4]">
                            · Visível apenas para @{currentUser.username}
                          </span>
                        </div>
                        {ephemeralNotice.targetChannelId && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveView(ephemeralNotice.targetChannelId!);
                              setEphemeralNotice(null);
                            }}
                            className="rounded bg-[#5865F2] px-2.5 py-1 text-xs font-medium text-white hover:bg-[#4752C4] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            Ir para o Ticket
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeView === 'logs' && (
              <div className="space-y-4">
                {transcriptLogs.length === 0 ? (
                  <div className="rounded-lg border border-[#3F4147] bg-[#2B2D31] p-6 text-center">
                    <p className="text-sm text-[#DBDEE1]">
                      Nenhuma transcrição registrada ainda.
                    </p>
                    <p className="mt-1 text-xs text-[#949BA4]">
                      Abra um ticket, envie mensagens e clique em "{config.closeButtonLabel}" para gerar o arquivo .txt aqui.
                    </p>
                  </div>
                ) : (
                  transcriptLogs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-lg border border-[#3F4147] bg-[#2B2D31] p-4"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm font-medium text-white">
                          Transcrição de #{log.channelName}
                        </span>
                        <span className="text-xs text-[#949BA4] font-mono tabular-nums">
                          Encerrado por @{log.closedBy} · {log.timestamp}
                        </span>
                      </div>
                      <pre className="overflow-x-auto rounded bg-[#1E1F22] p-3 text-xs font-mono text-[#B5BAC1]">
                        {log.lines.join('\n')}
                      </pre>
                    </div>
                  ))
                )}
              </div>
            )}

            {currentTicket && (
              <div className="space-y-5">
                {currentTicket.messages.map((msg) => (
                  <div key={msg.id} className="flex items-start gap-4">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold overflow-hidden ${
                        msg.authorRole === 'bot'
                          ? 'bg-[#111317] text-[#59FF4D] border border-[#242B35]'
                          : msg.authorRole === 'staff'
                          ? 'bg-[#59FF4D] text-[#0A1A09]'
                          : 'bg-[#5865F2] text-white'
                      }`}
                    >
                      {msg.authorRole === 'bot' && activeLogoSrc && !logoError ? (
                        <img
                          src={activeLogoSrc}
                          alt={config.brandName}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        msg.authorName.slice(0, 2).toUpperCase()
                      )}
                    </div>

                    <div className="flex-1 min-w-0 max-w-[540px]">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[15px] font-medium text-white">
                          {msg.authorName}
                        </span>
                        {msg.authorRole === 'bot' && (
                          <span className="rounded bg-[#5865F2] px-1.5 py-0.5 text-[10px] font-semibold text-white leading-none">
                            APP
                          </span>
                        )}
                        {msg.authorRole === 'staff' && (
                          <span className="text-[11px] font-medium text-[#59FF4D]">
                            Equipe
                          </span>
                        )}
                        <span className="text-xs text-[#949BA4]">{msg.timestamp}</span>
                      </div>

                      {msg.content && (
                        <p className="text-sm text-[#DBDEE1] leading-relaxed">
                          {msg.content}
                        </p>
                      )}

                      {msg.embed && (
                        <div className="mt-2">
                          <div
                            className="rounded bg-[#2B2D31] p-4 border-l-4"
                            style={{ borderLeftColor: msg.embed.color }}
                          >
                            <div className="flex items-start justify-between gap-4">
                              <div className="min-w-0 flex-1">
                                <h4 className="text-sm font-bold text-white mb-2">
                                  {msg.embed.title}
                                </h4>
                                <div className="text-[13.5px] leading-relaxed text-[#DBDEE1]">
                                  {renderFormattedText(msg.embed.description)}
                                </div>
                              </div>
                              {msg.embed.showThumbnail && activeLogoSrc && !logoError && (
                                <img
                                  src={activeLogoSrc}
                                  alt="Logo"
                                  referrerPolicy="no-referrer"
                                  className="h-14 w-14 shrink-0 rounded-lg object-cover border border-white/10"
                                />
                              )}
                            </div>
                            <div className="mt-3 text-[11px] text-[#949BA4]">
                              {msg.embed.footer} · Hoje às {currentTicket.openedAt}
                            </div>
                          </div>

                          {msg.embed.showCloseButton && (
                            <div className="mt-2.5">
                              <button
                                type="button"
                                onClick={() => handleCloseTicket(currentTicket)}
                                disabled={currentTicket.closingIn !== null}
                                className="inline-flex items-center gap-2 rounded bg-[#DA373C] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#A12828] disabled:opacity-60 transition-colors cursor-pointer"
                              >
                                <Lock className="h-3.5 w-3.5" />
                                <span>{config.closeButtonLabel}</span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Chat Input Footer */}
          <div className="border-t border-[#1E1F22] px-5 py-3.5">
            {currentTicket ? (
              <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                <input
                  type="text"
                  value={draftMessage}
                  onChange={(e) => setDraftMessage(e.target.value)}
                  disabled={currentTicket.closingIn !== null}
                  placeholder={
                    currentTicket.closingIn !== null
                      ? 'Canal sendo encerrado...'
                      : `Conversar em #${currentTicket.name} como ${currentUser.displayName}`
                  }
                  className="flex-1 rounded-lg bg-[#383A40] px-4 py-2.5 text-sm text-white placeholder-[#949BA4] focus:outline-none focus:ring-2 focus:ring-[#59FF4D]/50 disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!draftMessage.trim() || currentTicket.closingIn !== null}
                  className="flex items-center gap-1.5 rounded-lg bg-[#59FF4D] px-4 py-2.5 text-xs font-semibold text-[#0A1A09] hover:bg-[#49E03E] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Enviar</span>
                </button>
              </form>
            ) : (
              <div className="rounded-lg bg-[#2B2D31] px-4 py-2.5 text-xs text-[#949BA4]">
                {activeView === 'panel'
                  ? 'Canal somente leitura para membros. Use o menu acima para abrir um ticket de teste.'
                  : 'Canal de registros automáticos do bot.'}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
