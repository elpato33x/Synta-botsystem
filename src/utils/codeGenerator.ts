import {
  BotExportFile,
  BotHardeningOptions,
  PanelConfig,
  TicketOption,
} from '../types/bot';

function escapeSingleQuotes(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n');
}

function toHexNumberLiteral(hex: string): string {
  const clean = hex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `0x${clean.toLowerCase()}`;
  }
  return '0x59ff4d';
}

export function sanitizeDiscordSlug(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42) || 'usuario'
  );
}

export function generateBotIndexTs(
  config: PanelConfig,
  options: TicketOption[],
  hardening: BotHardeningOptions
): string {
  const colorLiteral = toHexNumberLiteral(config.embedColor);
  const serializedOptions = options
    .map(
      (opt) => `  {
    label: '${escapeSingleQuotes(opt.label)}',
    description: '${escapeSingleQuotes(opt.description)}',
    value: '${escapeSingleQuotes(opt.value)}',
    emoji: '${escapeSingleQuotes(opt.emoji)}',
    prefix: '${escapeSingleQuotes(opt.prefix)}',
  }`
    )
    .join(',\n');

  const checklistLines = config.welcomeChecklist
    .filter((item) => item.trim().length > 0)
    .map((item) => `• ${escapeSingleQuotes(item.trim())}`)
    .join('\\n');

  const channelLookupCode = hardening.fetchGuildChannels
    ? `    const channels = await interaction.guild.channels.fetch();
    const existing = channels.find(
      (c) => c && c.name === channelName
    );`
    : `    const existing = interaction.guild.channels.cache.find(
      (c) => c.name === channelName
    );`;

  const slugHelper = hardening.sanitizeChannelName
    ? `
function sanitizeChannelPart(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42) || 'usuario'
  );
}
`
    : '';

  const channelNameExpression = hardening.sanitizeChannelName
    ? '`${selected.prefix}-${sanitizeChannelPart(interaction.user.username)}`'
    : '`${selected.prefix}-${interaction.user.username.toLowerCase()}`';

  const slashImports = hardening.registerSlashCommand
    ? `,
  AttachmentBuilder,
  REST,
  Routes,
  SlashCommandBuilder`
    : hardening.generateTranscript
    ? `,
  AttachmentBuilder`
    : '';

  const transcriptImportsFixed =
    hardening.generateTranscript && !hardening.registerSlashCommand
      ? slashImports
      : slashImports;

  const logEnvLine = hardening.generateTranscript
    ? `\nconst LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID || ''; // Canal opcional para transcrições (.txt)`
    : '';

  const slashCommandSetup = hardening.registerSlashCommand
    ? `
  // Registra comando /painel automaticamente no servidor principal
  if (client.application && GUILD_ID) {
    const rest = new REST({ version: '10' }).setToken(TOKEN);
    const panelCmd = new SlashCommandBuilder()
      .setName('painel')
      .setDescription('Envia o painel de atendimento da ${escapeSingleQuotes(config.brandName)}')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

    await rest
      .put(Routes.applicationGuildCommands(client.application.id, GUILD_ID), {
        body: [panelCmd.toJSON()],
      })
      .catch((err) => console.error('[SYNTAX BOT] Falha ao registrar /painel:', err));
  }`
    : '';

  const slashHandler = hardening.registerSlashCommand
    ? `
  // Comando administrativo /painel
  if (interaction.isChatInputCommand() && interaction.commandName === 'painel') {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        content: 'Apenas administradores podem publicar o painel.',
        ephemeral: true,
      });
    }

    if (interaction.channel && 'send' in interaction.channel) {
      await interaction.channel.send(buildPanelPayload());
      return interaction.reply({
        content: 'Painel publicado neste canal.',
        ephemeral: true,
      });
    }
  }
`
    : '';

  const closeAuthCheck = hardening.staffOrOwnerCloseCheck
    ? `    const member = interaction.guild
      ? await interaction.guild.members.fetch(interaction.user.id).catch(() => null)
      : null;
    const isStaff = member?.roles.cache.has(STAFF_ROLE_ID) ?? false;
    const isAdmin = member?.permissions.has(PermissionFlagsBits.ManageChannels) ?? false;
    const isOwner =
      interaction.channel &&
      'topic' in interaction.channel &&
      interaction.channel.topic?.includes(\`owner:\${interaction.user.id}\`);

    if (!isStaff && !isAdmin && !isOwner) {
      return interaction.reply({
        content: 'Apenas o autor do ticket ou a equipe de atendimento pode encerrar este canal.',
        ephemeral: true,
      });
    }
`
    : '';

  const transcriptBlock = hardening.generateTranscript
    ? `    if (LOG_CHANNEL_ID && interaction.channel && 'messages' in interaction.channel) {
      const fetched = await interaction.channel.messages.fetch({ limit: 100 }).catch(() => null);
      if (fetched) {
        const lines = [...fetched.values()]
          .reverse()
          .map((m) => \`[\${m.createdAt.toISOString()}] \${m.author.tag}: \${m.content || '[embed/anexo]'}\`);
        const buffer = Buffer.from(lines.join('\\n'), 'utf-8');
        const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
          const channelTitle = 'name' in interaction.channel ? interaction.channel.name : 'ticket';
          const file = new AttachmentBuilder(buffer, { name: \`transcript-\${channelTitle}.txt\` });
          await logChannel.send({
            content: \`Transcrição de #\${channelTitle} (encerrado por \${interaction.user.tag})\`,
            files: [file],
          });
        }
      }
    }
`
    : '';

  const guildEnvLine = hardening.registerSlashCommand
    ? `\nconst GUILD_ID = process.env.GUILD_ID || ''; // ID do servidor Discord (para comando /painel)`
    : '';

  return `import 'dotenv/config';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder${transcriptImportsFixed},
} from 'discord.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

// Configurações via variáveis de ambiente (.env ou painel da BlazeHosting)
const TOKEN = process.env.DISCORD_TOKEN!;
const TICKET_CHANNEL_ID = process.env.TICKET_CHANNEL_ID!; // Canal #${escapeSingleQuotes(config.ticketChannelName)}
const CATEGORY_ID = process.env.TICKET_CATEGORY_ID!; // Categoria onde os tickets serão abertos
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID!; // ID do cargo ${escapeSingleQuotes(config.staffRoleName)}${guildEnvLine}${logEnvLine}

const LOGO_URL = process.env.LOGO_URL || ''; // Link da logo hexagonal verde
const BANNER_URL = process.env.BANNER_URL || ''; // Link do banner TICKET // SUPPORT

const TICKET_OPTIONS = [
${serializedOptions}
];
${slugHelper}
function buildPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(${colorLiteral})
    .setTitle('${escapeSingleQuotes(config.panelTitle)}')
    .setDescription(
      '${escapeSingleQuotes(config.panelDescription)}'
    )
    .setFooter({ text: '${escapeSingleQuotes(config.panelFooter)}' });

  if (LOGO_URL) embed.setThumbnail(LOGO_URL);
  if (BANNER_URL) embed.setImage(BANNER_URL);

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('syntax_ticket_select')
    .setPlaceholder('${escapeSingleQuotes(config.selectPlaceholder)}')
    .addOptions(
      TICKET_OPTIONS.map((opt) =>
        new StringSelectMenuOptionBuilder()
          .setLabel(opt.label)
          .setDescription(opt.description)
          .setValue(opt.value)
          .setEmoji(opt.emoji)
      )
    );

  const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);

  return { embeds: [embed], components: [row] };
}

client.once('ready', async () => {
  console.log(\`[SYNTAX BOT] Online como \${client.user?.tag}\`);
${slashCommandSetup}
  // Envia o painel automaticamente se SEND_PANEL=1 estiver no .env
  if (process.env.SEND_PANEL === '1' && TICKET_CHANNEL_ID) {
    const channel = await client.channels.fetch(TICKET_CHANNEL_ID).catch(() => null);
    if (channel && channel.isTextBased() && 'send' in channel) {
      await channel.send(buildPanelPayload());
      console.log('[SYNTAX BOT] Painel de tickets enviado com sucesso.');
    }
  }
});

client.on('interactionCreate', async (interaction) => {${slashHandler}
  // Seleção no menu dropdown
  if (interaction.isStringSelectMenu() && interaction.customId === 'syntax_ticket_select') {
    const selected = TICKET_OPTIONS.find((opt) => opt.value === interaction.values[0]);
    if (!selected || !interaction.guild) return;

    await interaction.deferReply({ ephemeral: true });

    const channelName = ${channelNameExpression};
${channelLookupCode}

    if (existing) {
      return interaction.editReply({
        content: \`Você já possui um atendimento aberto em \${existing}.\`,
      });
    }

    const ticketChannel = await interaction.guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: CATEGORY_ID || undefined,
      topic: \`owner:\${interaction.user.id} | sector:\${selected.value}\`,
      permissionOverwrites: [
        {
          id: interaction.guild.id,
          deny: [PermissionFlagsBits.ViewChannel],
        },
        {
          id: interaction.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
          ],
        },
        {
          id: STAFF_ROLE_ID,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageMessages,
          ],
        },
      ],
    });

    const ticketEmbed = new EmbedBuilder()
      .setColor(${colorLiteral})
      .setTitle(\`\${selected.emoji} \${selected.label.toUpperCase()}\`)
      .setDescription(
        \`Olá \${interaction.user}, seu atendimento foi aberto com sucesso.\\n\\n**Para agilizar, informe:**\\n${checklistLines}\\n\\nNossa equipe (<@&\${STAFF_ROLE_ID}>) irá responder em breve.\`
      )
      .setFooter({ text: '${escapeSingleQuotes(config.brandName)} • Atendimento Privado' })
      .setTimestamp();

    if (LOGO_URL) ticketEmbed.setThumbnail(LOGO_URL);

    const closeBtn = new ButtonBuilder()
      .setCustomId('syntax_ticket_close')
      .setLabel('${escapeSingleQuotes(config.closeButtonLabel)}')
      .setStyle(ButtonStyle.Danger)
      .setEmoji('🔒');

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(closeBtn);

    await ticketChannel.send({
      content: \`\${interaction.user} | <@&\${STAFF_ROLE_ID}>\`,
      embeds: [ticketEmbed],
      components: [row],
    });

    return interaction.editReply({
      content: \`✅ Seu ticket foi aberto em \${ticketChannel}\`,
    });
  }

  // Botão fechar ticket
  if (interaction.isButton() && interaction.customId === 'syntax_ticket_close') {
${closeAuthCheck}    await interaction.reply({
      content: '🔒 Encerrando atendimento e excluindo este canal em ${config.closeCountdownSeconds} segundos...',
    });
${transcriptBlock}
    setTimeout(async () => {
      if (interaction.channel && 'delete' in interaction.channel) {
        await interaction.channel.delete().catch(() => null);
      }
    }, ${config.closeCountdownSeconds * 1000});
  }
});

client.login(TOKEN);
`;
}

export function generateExportFiles(
  config: PanelConfig,
  options: TicketOption[],
  hardening: BotHardeningOptions
): BotExportFile[] {
  const envExtras: string[] = [];
  if (hardening.registerSlashCommand) {
    envExtras.push('# ID do servidor Discord (necessário para registrar /painel)');
    envExtras.push('GUILD_ID="000000000000000000"');
  }
  if (hardening.generateTranscript) {
    envExtras.push('# Canal opcional para salvar transcrições (.txt) antes de fechar');
    envExtras.push('LOG_CHANNEL_ID="000000000000000000"');
  }

  const envContent = `# Token do Bot (Discord Developer Portal -> Bot -> Reset Token)
DISCORD_TOKEN="SEU_TOKEN_AQUI"

# IDs do Servidor Discord (ative o Modo Desenvolvedor no Discord para copiar)
TICKET_CHANNEL_ID="000000000000000000"
TICKET_CATEGORY_ID="000000000000000000"
STAFF_ROLE_ID="000000000000000000"
${envExtras.length > 0 ? '\n' + envExtras.join('\n') + '\n' : ''}
# Assets visuais hospedados (CDN Discord, Imgur ou seu domínio)
LOGO_URL="${config.customLogoUrl || ''}"
BANNER_URL="${config.customBannerUrl || ''}"

# Defina como 1 apenas na primeira execução para enviar o painel no canal
SEND_PANEL="0"
`;

  const packageJson = `{
  "name": "syntax-studio-ticket-bot",
  "version": "1.0.0",
  "description": "Bot de atendimento via tickets Discord da ${config.brandName}",
  "type": "module",
  "main": "src/index.ts",
  "engines": {
    "node": ">=18.18.0"
  },
  "scripts": {
    "start": "tsx src/index.ts",
    "dev": "tsx watch src/index.ts",
    "build": "echo \"Bot ready for tsx\"",
    "typecheck": "tsc --noEmit"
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
}
`;

  const tsConfig = `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "strict": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src/**/*"]
}
`;

  const readme = `# ${config.brandName} — Ticket Bot (Discord.js v14)

Projeto pronto para hospedagem em **BlazeHosting**, VPS Linux ou Railway.

## 1. Instalação

\`\`\`bash
npm install
\`\`\`

## 2. Variáveis de Ambiente

Renomeie \`.env.example\` para \`.env\` (ou preencha na aba Variáveis/Startup da BlazeHosting):

- \`DISCORD_TOKEN\`: Token gerado no Discord Developer Portal.
- \`TICKET_CHANNEL_ID\`: ID do canal público \`#${config.ticketChannelName}\`.
- \`TICKET_CATEGORY_ID\`: ID da categoria onde os tickets privados serão criados.
- \`STAFF_ROLE_ID\`: ID do cargo \`@${config.staffRoleName}\`.
- \`SEND_PANEL\`: Use \`1\` na primeira inicialização para publicar o painel e depois volte para \`0\`.

## 3. Permissões Necessárias no Bot

- Ver Canais (\`ViewChannel\`)
- Gerenciar Canais (\`ManageChannels\`)
- Enviar Mensagens (\`SendMessages\`)
- Inserir Links / Embeds (\`EmbedLinks\`)
- Anexar Arquivos (\`AttachFiles\`)
- Ler Histórico de Mensagens (\`ReadMessageHistory\`)
- Gerenciar Mensagens (\`ManageMessages\`)

## 4. Inicialização

\`\`\`bash
npm start
\`\`\`
`;

  return [
    {
      path: 'src/index.ts',
      language: 'typescript',
      content: generateBotIndexTs(config, options, hardening),
      description: 'Código principal do bot discord.js v14 atualizado com suas configurações.',
    },
    {
      path: 'package.json',
      language: 'json',
      content: packageJson,
      description: 'Dependências e script npm start com tsx para rodar TypeScript direto.',
    },
    {
      path: '.env.example',
      language: 'env',
      content: envContent,
      description: 'Modelo de variáveis de ambiente compatível com .env ou BlazeHosting.',
    },
    {
      path: 'tsconfig.json',
      language: 'json',
      content: tsConfig,
      description: 'Configuração TypeScript ES2022 para validação de tipos.',
    },
    {
      path: 'README.md',
      language: 'markdown',
      content: readme,
      description: 'Guia rápido de instalação, permissões e deploy.',
    },
  ];
}
