export interface TicketOption {
  id: string;
  label: string;
  description: string;
  value: string;
  emoji: string;
  prefix: string;
}

export interface PanelConfig {
  brandName: string;
  embedColor: string;
  panelTitle: string;
  panelDescription: string;
  panelFooter: string;
  selectPlaceholder: string;
  ticketChannelName: string;
  ticketCategoryName: string;
  staffRoleName: string;
  useBuiltInLogo: boolean;
  customLogoUrl: string;
  useBuiltInBanner: boolean;
  customBannerUrl: string;
  welcomeChecklist: string[];
  closeButtonLabel: string;
  closeCountdownSeconds: number;
}

export interface BotHardeningOptions {
  sanitizeChannelName: boolean;
  fetchGuildChannels: boolean;
  staffOrOwnerCloseCheck: boolean;
  generateTranscript: boolean;
  registerSlashCommand: boolean;
}

export interface SimulatedMessage {
  id: string;
  authorName: string;
  authorRole: 'client' | 'staff' | 'bot';
  timestamp: string;
  content?: string;
  embed?: {
    color: string;
    authorLabel?: string;
    title: string;
    description: string;
    fields?: { name: string; value: string; inline?: boolean }[];
    showBanner?: boolean;
    footer: string;
    showThumbnail?: boolean;
  };
  attachmentName?: string;
}

export interface SimulatedChannel {
  id: string;
  ticketNumber: string;
  name: string;
  optionValue: string;
  optionLabel: string;
  optionEmoji: string;
  openedBy: string;
  openedByUsername: string;
  openedAt: string;
  openedDateLabel: string;
  claimedBy: string | null;
  closingIn: number | null;
  messages: SimulatedMessage[];
}

export interface BotExportFile {
  path: string;
  language: 'typescript' | 'json' | 'env' | 'markdown';
  content: string;
  description: string;
}

export const GENERATED_LOGO_ASSET = '/src/assets/images/syntax_hex_logo_1798237980896.jpg';
export const GENERATED_BANNER_ASSET = '/src/assets/images/ticket_support_banner_1798237982123.jpg';

export const DEFAULT_TICKET_OPTIONS: TicketOption[] = [
  {
    id: 'opt-orcamento',
    label: 'Orçamento / Projeto',
    description: 'Sites, Web Apps, SaaS, dashboards e automações com IA',
    value: 'orcamento',
    emoji: '💻',
    prefix: 'orcamento',
  },
  {
    id: 'opt-suporte',
    label: 'Suporte Técnico',
    description: 'Ajustes, manutenção e acompanhamento de projetos ativos',
    value: 'suporte',
    emoji: '🛠️',
    prefix: 'suporte',
  },
  {
    id: 'opt-financeiro',
    label: 'Financeiro',
    description: 'Pagamentos, faturas, contratos e comprovantes',
    value: 'financeiro',
    emoji: '💳',
    prefix: 'financeiro',
  },
  {
    id: 'opt-parcerias',
    label: 'Parcerias & Comercial',
    description: 'Propostas, indicações e negócios B2B',
    value: 'parcerias',
    emoji: '🤝',
    prefix: 'parcerias',
  },
  {
    id: 'opt-lgpd',
    label: 'Privacidade / LGPD',
    description: 'Acesso, correção ou exclusão de dados pessoais',
    value: 'lgpd',
    emoji: '🛡️',
    prefix: 'lgpd',
  },
];

export const DEFAULT_PANEL_CONFIG: PanelConfig = {
  brandName: 'Syntax Studio',
  embedColor: '#59FF4D',
  panelTitle: 'ATENDIMENTO SYNTAX STUDIO',
  panelDescription:
    'Precisa de ajuda ou quer iniciar um projeto com a **Syntax Studio**?\nSelecione abaixo o setor correspondente ao seu atendimento e aguarde um membro da equipe responder.',
  panelFooter: 'Syntax Studio • Commercial • Client Care • Technical',
  selectPlaceholder: 'Selecione o motivo do contato',
  ticketChannelName: '・ticket',
  ticketCategoryName: 'ATENDIMENTOS',
  staffRoleName: 'Equipe Atendimento',
  useBuiltInLogo: true,
  customLogoUrl: '',
  useBuiltInBanner: true,
  customBannerUrl: '',
  welcomeChecklist: [
    'Seu nome e empresa/projeto;',
    'O que você precisa construir ou resolver;',
    'Prazo desejado (se houver).',
  ],
  closeButtonLabel: 'Fechar Ticket',
  closeCountdownSeconds: 5,
};

export const DEFAULT_HARDENING_OPTIONS: BotHardeningOptions = {
  sanitizeChannelName: true,
  fetchGuildChannels: true,
  staffOrOwnerCloseCheck: true,
  generateTranscript: false,
  registerSlashCommand: false,
};
