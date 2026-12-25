import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { BotHardeningOptions, PanelConfig } from '../types/bot';

interface BlazeDeployGuideProps {
  config: PanelConfig;
  hardening: BotHardeningOptions;
}

interface PermissionDef {
  id: string;
  label: string;
  apiName: string;
  bitValue: bigint;
  required: boolean;
  reason: string;
}

const BOT_PERMISSIONS: PermissionDef[] = [
  {
    id: 'view_channel',
    label: 'Ver Canais',
    apiName: 'ViewChannel',
    bitValue: 1n << 10n,
    required: true,
    reason: 'Necessário para ler o canal do painel e os tickets abertos.',
  },
  {
    id: 'manage_channels',
    label: 'Gerenciar Canais',
    apiName: 'ManageChannels',
    bitValue: 1n << 4n,
    required: true,
    reason: 'Cria canais privados na categoria e exclui após a contagem regressiva.',
  },
  {
    id: 'send_messages',
    label: 'Enviar Mensagens',
    apiName: 'SendMessages',
    bitValue: 1n << 11n,
    required: true,
    reason: 'Publica o painel de atendimento e a mensagem inicial dentro do ticket.',
  },
  {
    id: 'embed_links',
    label: 'Inserir Links / Embeds',
    apiName: 'EmbedLinks',
    bitValue: 1n << 14n,
    required: true,
    reason: 'Permite renderizar as Embeds verdes da Syntax Studio com thumbnail e banner.',
  },
  {
    id: 'attach_files',
    label: 'Anexar Arquivos',
    apiName: 'AttachFiles',
    bitValue: 1n << 15n,
    required: true,
    reason: 'Envia arquivos de transcrição (.txt) quando habilitado.',
  },
  {
    id: 'read_history',
    label: 'Ler Histórico de Mensagens',
    apiName: 'ReadMessageHistory',
    bitValue: 1n << 16n,
    required: true,
    reason: 'Permite ler mensagens recentes ao gerar transcrições de fechamento.',
  },
  {
    id: 'manage_messages',
    label: 'Gerenciar Mensagens',
    apiName: 'ManageMessages',
    bitValue: 1n << 13n,
    required: false,
    reason: 'Recomendado para moderação e limpeza de mensagens em tickets.',
  },
];

export const BlazeDeployGuide: React.FC<BlazeDeployGuideProps> = ({
  config,
  hardening,
}) => {
  const [clientId, setClientId] = useState('');
  const [selectedPerms, setSelectedPerms] = useState<string[]>(
    BOT_PERMISSIONS.map((p) => p.id)
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const togglePerm = (id: string) => {
    setSelectedPerms((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const permissionsBitfield = useMemo(() => {
    let total = 0n;
    for (const p of BOT_PERMISSIONS) {
      if (selectedPerms.includes(p.id)) {
        total |= p.bitValue;
      }
    }
    return total.toString();
  }, [selectedPerms]);

  const inviteUrl = useMemo(() => {
    const cleanId = clientId.trim() || 'SEU_APPLICATION_ID';
    const scopes = hardening.registerSlashCommand
      ? 'bot%20applications.commands'
      : 'bot';
    return `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(
      cleanId
    )}&permissions=${permissionsBitfield}&scope=${scopes}`;
  }, [clientId, permissionsBitfield, hardening.registerSlashCommand]);

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const envRows = [
    {
      key: 'DISCORD_TOKEN',
      required: 'Obrigatória',
      desc: 'Token secreto do bot gerado em Discord Developer Portal -> Bot -> Reset Token.',
    },
    {
      key: 'TICKET_CHANNEL_ID',
      required: 'Obrigatória',
      desc: `ID do canal público #${config.ticketChannelName} onde o painel será enviado.`,
    },
    {
      key: 'TICKET_CATEGORY_ID',
      required: 'Obrigatória',
      desc: `ID da categoria "${config.ticketCategoryName}" onde os canais privados serão criados.`,
    },
    {
      key: 'STAFF_ROLE_ID',
      required: 'Obrigatória',
      desc: `ID do cargo @${config.staffRoleName} que terá permissão automática em todos os tickets.`,
    },
    {
      key: 'LOGO_URL',
      required: 'Opcional',
      desc: 'Link direto (HTTPS) da logo hexagonal verde exibida no thumbnail da embed.',
    },
    {
      key: 'BANNER_URL',
      required: 'Opcional',
      desc: 'Link direto (HTTPS) do banner TICKET // SUPPORT exibido na base da embed.',
    },
    {
      key: 'SEND_PANEL',
      required: 'Opcional',
      desc: 'Use "1" apenas no primeiro start para publicar o painel e depois retorne para "0".',
    },
    ...(hardening.registerSlashCommand
      ? [
          {
            key: 'GUILD_ID',
            required: 'Obrigatória (/painel)',
            desc: 'ID do servidor Discord para registrar o comando /painel instantaneamente.',
          },
        ]
      : []),
    ...(hardening.generateTranscript
      ? [
          {
            key: 'LOG_CHANNEL_ID',
            required: 'Opcional (Transcrição)',
            desc: 'ID do canal privado de logs onde os arquivos .txt serão salvos ao fechar.',
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-xl font-semibold text-white">
          Deploy na BlazeHosting e Calculadora de Permissões
        </h2>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Checklist técnico para configurar variáveis de ambiente, gerar o link de convite do bot e iniciar o processo Node/TypeScript.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Permissions & OAuth2 Invite Builder */}
        <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-white">
                Permissões do Bot no Servidor
              </h3>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                Marque as permissões desejadas para calcular o bitfield exato do convite OAuth2.
              </p>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-[#94A3B8]">Bitfield</div>
              <div className="font-mono text-sm font-semibold text-[#59FF4D] tabular-nums">
                {permissionsBitfield}
              </div>
            </div>
          </div>

          <div className="divide-y divide-[#242B35] border-y border-[#242B35]">
            {BOT_PERMISSIONS.map((perm) => {
              const checked = selectedPerms.includes(perm.id);
              return (
                <label
                  key={perm.id}
                  className="flex items-start gap-3 py-3 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePerm(perm.id)}
                    className="mt-1 accent-[#59FF4D]"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-white">{perm.label}</span>
                      <span className="font-mono text-[#64748B]">{perm.apiName}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">{perm.reason}</p>
                  </div>
                </label>
              );
            })}
          </div>

          <div className="space-y-3">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#CBD5E1]">
                Application ID (Client ID do Discord Developer Portal)
              </span>
              <input
                type="text"
                placeholder="Ex.: 1345678901234567890"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="w-full rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2 font-mono text-sm text-white placeholder-[#64748B] focus:border-[#59FF4D] focus:outline-none"
              />
            </label>

            <div className="rounded-lg border border-[#242B35] bg-[#0B0E11] p-3">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-[11px] font-medium text-[#94A3B8]">
                  Link de Convite OAuth2 Gerado
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText('invite', inviteUrl)}
                    className="flex items-center gap-1 text-xs font-medium text-[#59FF4D] hover:underline cursor-pointer"
                  >
                    {copiedKey === 'invite' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                  {clientId.trim().length > 10 && (
                    <a
                      href={inviteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-xs font-medium text-[#CBD5E1] hover:text-white"
                    >
                      <span>Abrir</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
              <p className="break-all font-mono text-xs text-[#CBD5E1]">{inviteUrl}</p>
            </div>
          </div>
        </section>

        {/* BlazeHosting Startup & Intents Guide */}
        <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Passo a Passo na BlazeHosting
            </h3>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Configuração recomendada para Node.js 20+ com TypeScript via <code className="text-[#CBD5E1]">tsx</code>.
            </p>
          </div>

          <ol className="space-y-4 text-sm text-[#CBD5E1]">
            <li className="space-y-1">
              <div className="font-display font-semibold text-white">
                01. Envie o bundle ZIP ou conecte o repositório GitHub
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Se conectar este repositório via GitHub na BlazeHosting, defina a variável <code className="text-[#59FF4D]">MAIN_FILE</code> como <code className="text-[#CBD5E1]">bot.ts</code> (o projeto já inclui <code className="text-[#CBD5E1]">.npmrc</code> com <code className="text-[#CBD5E1]">legacy-peer-deps=true</code> para evitar erros ERESOLVE). Ou clique em <strong className="text-white">Baixar Projeto (.zip)</strong> para subir apenas os arquivos do bot.
              </p>
            </li>

            <li className="space-y-1">
              <div className="font-display font-semibold text-white">
                02. Instale as dependências e defina o comando de startup
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                No painel de <em>Startup</em>, configure o arquivo principal ou comando de inicialização para rodar TypeScript diretamente:
              </p>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-[#242B35] bg-[#0B0E11] px-3 py-2">
                <code className="font-mono text-xs text-[#59FF4D]">
                  npm install && npm start
                </code>
                <button
                  type="button"
                  onClick={() => copyText('cmd', 'npm install && npm start')}
                  className="text-xs text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  {copiedKey === 'cmd' ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </li>

            <li className="space-y-1">
              <div className="font-display font-semibold text-white">
                03. Ative os Gateway Intents corretos
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                O script utiliza <code className="text-[#CBD5E1]">Guilds</code> e <code className="text-[#CBD5E1]">GuildMessages</code>. Não é necessário ativar Intents privilegiados, a menos que você adicione leitura de conteúdo de mensagens para transcrição avançada (<code className="text-[#CBD5E1]">MessageContent</code>).
              </p>
            </li>

            <li className="space-y-1">
              <div className="font-display font-semibold text-white">
                04. Publique o painel e desligue o envio automático
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">
                Ligue o bot com <code className="text-[#CBD5E1]">SEND_PANEL=1</code>. Assim que a mensagem aparecer em <code className="text-[#CBD5E1]">#{config.ticketChannelName}</code>, altere para <code className="text-[#CBD5E1]">SEND_PANEL=0</code> para evitar painéis duplicados ao reiniciar.
              </p>
            </li>
          </ol>
        </section>
      </div>

      {/* Environment Variables Table */}
      <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-4">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            Referência de Variáveis de Ambiente (.env)
          </h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            Cadastre estas chaves no arquivo <code className="text-[#CBD5E1]">.env</code> ou diretamente na aba de variáveis da sua hospedagem.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#242B35] text-xs font-medium text-[#94A3B8]">
                <th className="py-2.5 pr-4">Variável</th>
                <th className="py-2.5 pr-4">Obrigatoriedade</th>
                <th className="py-2.5">Descrição</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242B35] text-xs">
              {envRows.map((row) => (
                <tr key={row.key} className="hover:bg-[#171C24]">
                  <td className="py-3 pr-4 font-mono font-medium text-[#59FF4D] whitespace-nowrap">
                    {row.key}
                  </td>
                  <td className="py-3 pr-4 text-[#CBD5E1] whitespace-nowrap">
                    {row.required}
                  </td>
                  <td className="py-3 text-[#94A3B8] leading-relaxed">{row.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Troubleshooting ERESOLVE on BlazeHosting */}
      <section className="rounded-xl border border-[#242B35] bg-[#12161C] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-white">
              Erro ERESOLVE (esbuild / vite) na BlazeHosting
            </h3>
            <p className="mt-1 text-xs text-[#94A3B8] max-w-3xl leading-relaxed">
              Esse conflito acontece se você enviar para a BlazeHosting o <code className="text-[#CBD5E1]">package.json</code> da interface web (que contém <code className="text-[#CBD5E1]">vite</code>, <code className="text-[#CBD5E1]">esbuild</code> e <code className="text-[#CBD5E1]">@tailwindcss/vite</code>). O bot do Discord não usa Vite nem Tailwind: use apenas o bundle do botão <strong className="text-white">Baixar Projeto (.zip)</strong> ou substitua o <code className="text-[#CBD5E1]">package.json</code> na aba Arquivos pelo modelo abaixo.
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              copyText(
                'bot-pkg',
                `{
  "name": "syntax-studio-ticket-bot",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.ts",
  "engines": {
    "node": ">=18.18.0"
  },
  "scripts": {
    "start": "tsx src/index.ts"
  },
  "dependencies": {
    "discord.js": "^14.18.0",
    "dotenv": "^16.4.7"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2"
  }
}`
              )
            }
            className="flex items-center gap-1.5 rounded-lg bg-[#59FF4D] px-3.5 py-2 text-xs font-semibold text-[#0A1A09] hover:bg-[#49E03E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedKey === 'bot-pkg' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                <span>package.json Copiado</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copiar package.json do Bot</span>
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto rounded-lg border border-[#242B35] bg-[#0B0E11] p-4 font-mono text-xs text-[#E6EDF3]">
{`{
  "name": "syntax-studio-ticket-bot",
  "version": "1.0.0",
  "type": "module",
  "main": "src/index.ts",
  "engines": { "node": ">=18.18.0" },
  "scripts": { "start": "tsx src/index.ts" },
  "dependencies": {
    "discord.js": "^14.18.0",
    "dotenv": "^16.4.7"
  },
  "devDependencies": {
    "@types/node": "^22.10.0",
    "tsx": "^4.19.2",
    "typescript": "^5.7.2"
  }
}`}
        </pre>
      </section>
    </div>
  );
};
