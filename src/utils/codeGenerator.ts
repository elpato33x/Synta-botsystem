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

  const panelCommandJson = hardening.registerSlashCommand
    ? `,
    new SlashCommandBuilder()
      .setName('painel')
      .setDescription('Envia o painel de atendimento da ${escapeSingleQuotes(config.brandName)}')
      .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
      .toJSON()`
    : '';

  const panelSlashHandler = hardening.registerSlashCommand
    ? `
  if (interaction.isChatInputCommand() && interaction.commandName === 'painel') {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        content: 'Apenas administradores podem publicar o painel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (interaction.channel && 'send' in interaction.channel) {
      await interaction.channel.send(buildPanelPayload());
      return interaction.reply({
        content: 'Painel publicado neste canal.',
        flags: MessageFlags.Ephemeral,
      });
    }
  }
`
    : '';

  const closeStaffOnlyCheck = hardening.staffOrOwnerCloseCheck
    ? `    if (!isStaffMember(member)) {
      return interaction.reply({
        content: 'Apenas membros da equipe de atendimento podem executar esta ação.',
        flags: MessageFlags.Ephemeral,
      });
    }`
    : `    if (!member) {
      return interaction.reply({
        content: 'Membro não encontrado.',
        flags: MessageFlags.Ephemeral,
      });
    }`;

  return `import 'dotenv/config';
import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  GuildMember,
  MessageFlags,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  TextChannel,
} from 'discord.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

// Configurações via variáveis de ambiente (.env ou painel da BlazeHosting)
const TOKEN = process.env.DISCORD_TOKEN?.trim().replace(/^Bot\\s+/i, '') || '';
const TICKET_CHANNEL_ID = process.env.TICKET_CHANNEL_ID?.trim() || ''; // Canal #${escapeSingleQuotes(config.ticketChannelName)}
const CATEGORY_ID = process.env.TICKET_CATEGORY_ID?.trim() || ''; // Categoria onde os tickets serão abertos
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID?.trim() || ''; // ID do cargo ${escapeSingleQuotes(config.staffRoleName)}
const GUILD_ID = process.env.GUILD_ID?.trim() || ''; // Opcional para registrar slash commands instantaneamente
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID?.trim() || ''; // Canal privado da equipe para logs/controles

const LOGO_URL = process.env.LOGO_URL?.trim() || '';
const BANNER_URL = process.env.BANNER_URL?.trim() || '';

const TICKET_OPTIONS = [
${serializedOptions}
];

let ticketSequence = 0;
${slugHelper}
function isStaffMember(member: GuildMember | null): boolean {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions.has(PermissionFlagsBits.ManageChannels)) return true;
  if (STAFF_ROLE_ID && member.roles.cache.has(STAFF_ROLE_ID)) return true;
  return false;
}

function buildStaffActionRow(channelId: string) {
  const claimBtn = new ButtonBuilder()
    .setCustomId(\`syntax_ticket_claim:\${channelId}\`)
    .setLabel('Assumir Ticket')
    .setStyle(ButtonStyle.Primary);

  const transcriptBtn = new ButtonBuilder()
    .setCustomId(\`syntax_ticket_transcript:\${channelId}\`)
    .setLabel('Salvar Transcrição')
    .setStyle(ButtonStyle.Secondary);

  const closeBtn = new ButtonBuilder()
    .setCustomId(\`syntax_ticket_close:\${channelId}\`)
    .setLabel('${escapeSingleQuotes(config.closeButtonLabel)}')
    .setStyle(ButtonStyle.Danger);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    claimBtn,
    transcriptBtn,
    closeBtn
  );
}

function buildPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(${colorLiteral})
    .setAuthor({
      name: '${escapeSingleQuotes(config.brandName)} • Central de Atendimento',
      iconURL: LOGO_URL || undefined,
    })
    .setTitle('${escapeSingleQuotes(config.panelTitle)}')
    .setDescription(
      '${escapeSingleQuotes(config.panelDescription)}'
    )
    .setFooter({ text: '${escapeSingleQuotes(config.panelFooter)}' })
    .setTimestamp();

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

async function generateTranscriptAttachment(channel: TextChannel) {
  const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
  const lines = fetched
    ? [...fetched.values()]
        .reverse()
        .map(
          (m) =>
            \`[\${m.createdAt.toISOString()}] \${m.author.tag}: \${
              m.content || m.embeds[0]?.title || '[embed/anexo]'
            }\`
        )
    : ['Sem mensagens registradas.'];

  const buffer = Buffer.from(lines.join('\\n'), 'utf-8');
  return new AttachmentBuilder(buffer, {
    name: \`transcript-\${channel.name}.txt\`,
  });
}

client.once('clientReady', async () => {
  console.log(\`[SYNTAX BOT] Online como \${client.user?.tag}\`);

  if (client.application) {
    const commands = [
      new SlashCommandBuilder()
        .setName('staff')
        .setDescription('Abre o painel privado de controle do ticket (visível apenas para Equipe)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
        .toJSON()${panelCommandJson}
    ];

    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
      if (GUILD_ID) {
        await rest.put(Routes.applicationGuildCommands(client.application.id, GUILD_ID), {
          body: commands,
        });
      } else {
        await rest.put(Routes.applicationCommands(client.application.id), {
          body: commands,
        });
      }
      console.log('[SYNTAX BOT] Comandos registrados com sucesso.');
    } catch (err) {
      console.error('[SYNTAX BOT] Falha ao registrar comandos:', err);
    }
  }

  // Envia o painel automaticamente se SEND_PANEL=1 estiver no .env
  if (process.env.SEND_PANEL === '1' && TICKET_CHANNEL_ID) {
    const channel = await client.channels.fetch(TICKET_CHANNEL_ID).catch(() => null);
    if (channel && channel.isTextBased() && 'send' in channel) {
      await channel.send(buildPanelPayload());
      console.log('[SYNTAX BOT] Painel de tickets enviado com sucesso.');
    }
  }
});

client.on('interactionCreate', async (interaction) => {${panelSlashHandler}
  // Comando /staff dentro de um canal de ticket (ephemeral: membros NÃO veem botões)
  if (interaction.isChatInputCommand() && interaction.commandName === 'staff') {
    if (!interaction.guild || !interaction.channel) return;

    const member = await interaction.guild.members
      .fetch(interaction.user.id)
      .catch(() => null);

    if (!isStaffMember(member)) {
      return interaction.reply({
        content: 'Apenas membros da equipe de atendimento podem acessar este painel.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const isTicketChannel =
      'topic' in interaction.channel &&
      interaction.channel.topic?.includes('owner:');

    if (!isTicketChannel) {
      return interaction.reply({
        content: 'Use \`/staff\` dentro de um canal de ticket ativo.',
        flags: MessageFlags.Ephemeral,
      });
    }

    return interaction.reply({
      content: \`Painel privado da equipe para <#\${interaction.channel.id}>:\`,
      components: [buildStaffActionRow(interaction.channel.id)],
      flags: MessageFlags.Ephemeral,
    });
  }

  // Seleção no menu dropdown
  if (interaction.isStringSelectMenu() && interaction.customId === 'syntax_ticket_select') {
    const selected = TICKET_OPTIONS.find((opt) => opt.value === interaction.values[0]);
    if (!selected || !interaction.guild) return;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const channelName = ${channelNameExpression};
${channelLookupCode}

    if (existing) {
      return interaction.editReply({
        content: \`Você já possui um atendimento aberto em \${existing}.\`,
      });
    }

    ticketSequence += 1;
    const ticketNumber = String(ticketSequence).padStart(4, '0');
    const openedUnix = Math.floor(Date.now() / 1000);

    const permissionOverwrites = [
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
    ];

    if (STAFF_ROLE_ID) {
      permissionOverwrites.push({
        id: STAFF_ROLE_ID,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.ManageMessages,
        ],
      });
    }

    const ticketChannel = await interaction.guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: CATEGORY_ID || undefined,
      topic: \`owner:\${interaction.user.id} | sector:\${selected.value} | ticket:\${ticketNumber}\`,
      permissionOverwrites,
    });

    const staffMention = STAFF_ROLE_ID ? \`<@&\${STAFF_ROLE_ID}>\` : 'Equipe';

    const ticketEmbed = new EmbedBuilder()
      .setColor(${colorLiteral})
      .setAuthor({
        name: \`\${interaction.user.username} • Solicitante\`,
        iconURL: LOGO_URL || interaction.user.displayAvatarURL(),
      })
      .setTitle(\`\${selected.emoji} Ticket #\${ticketNumber} • \${selected.label}\`)
      .setDescription(
        \`Olá \${interaction.user}, atendimento de **\${selected.label}**.\\n${checklistLines}\`
      )
      .addFields(
        { name: 'Solicitante', value: \`\${interaction.user}\`, inline: true },
        { name: 'Setor', value: selected.label, inline: true },
        { name: 'Abertura', value: \`<t:\${openedUnix}:f>\`, inline: true }
      )
      .setFooter({ text: '${escapeSingleQuotes(config.brandName)} • Central de Atendimento Oficial' })
      .setTimestamp();

    if (LOGO_URL) ticketEmbed.setThumbnail(LOGO_URL);
    if (BANNER_URL) ticketEmbed.setImage(BANNER_URL);

    // Envia somente a embed pública — ZERO botões visíveis para membros
    const sentMsg = await ticketChannel.send({
      content: \`\${interaction.user} \${staffMention}\`,
      embeds: [ticketEmbed],
    });

    await ticketChannel
      .setTopic(
        \`owner:\${interaction.user.id} | sector:\${selected.value} | ticket:\${ticketNumber} | msg:\${sentMsg.id}\`
      )
      .catch(() => null);

    if (LOG_CHANNEL_ID) {
      const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
      if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
        const staffCard = new EmbedBuilder()
          .setColor(${colorLiteral})
          .setTitle(\`Novo Ticket #\${ticketNumber} • \${selected.label}\`)
          .setDescription(
            \`Canal: \${ticketChannel}\\nSolicitante: \${interaction.user}\\nUse os botões abaixo ou digite \\\`/staff\\\` no ticket.\`
          )
          .setTimestamp();

        await logChannel.send({
          embeds: [staffCard],
          components: [buildStaffActionRow(ticketChannel.id)],
        });
      }
    }

    return interaction.editReply({
      content: \`✅ Seu ticket foi aberto em \${ticketChannel}\`,
    });
  }

  // Botões exclusivos da Staff
  if (interaction.isButton()) {
    const [action, targetChannelId] = interaction.customId.split(':');
    const isLegacyClose = interaction.customId === 'syntax_ticket_close';

    if (
      !isLegacyClose &&
      action !== 'syntax_ticket_claim' &&
      action !== 'syntax_ticket_transcript' &&
      action !== 'syntax_ticket_close'
    ) {
      return;
    }

    if (!interaction.guild) return;
    const member = await interaction.guild.members
      .fetch(interaction.user.id)
      .catch(() => null);

${closeStaffOnlyCheck}

    const channelId = targetChannelId || interaction.channelId;
    const ticketChannel = (await client.channels
      .fetch(channelId)
      .catch(() => null)) as TextChannel | null;

    if (!ticketChannel || ticketChannel.type !== ChannelType.GuildText) {
      return interaction.reply({
        content: 'Este canal de ticket não existe mais.',
        flags: MessageFlags.Ephemeral,
      });
    }

    if (action === 'syntax_ticket_claim') {
      const msgMatch = ticketChannel.topic?.match(/msg:(\\d+)/);
      if (msgMatch) {
        const msg = await ticketChannel.messages.fetch(msgMatch[1]).catch(() => null);
        if (msg && msg.embeds[0]) {
          const updatedEmbed = EmbedBuilder.from(msg.embeds[0]);
          const existingFields = updatedEmbed.data.fields || [];
          if (!existingFields.some((f) => f.name === 'Responsável')) {
            updatedEmbed.addFields({
              name: 'Responsável',
              value: \`\${interaction.user}\`,
              inline: true,
            });
            await msg.edit({ embeds: [updatedEmbed] }).catch(() => null);
          }
        }
      }

      await ticketChannel.send({
        content: \`✅ Atendimento assumido por \${interaction.user}.\`,
      });

      return interaction.reply({
        content: \`Você assumiu o ticket \${ticketChannel}.\`,
        flags: MessageFlags.Ephemeral,
      });
    }

    if (action === 'syntax_ticket_transcript') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const file = await generateTranscriptAttachment(ticketChannel);

      if (LOG_CHANNEL_ID) {
        const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
          await logChannel.send({
            content: \`📄 Transcrição salva de #\${ticketChannel.name} por \${interaction.user}\`,
            files: [file],
          });
        }
      }

      return interaction.editReply({
        content: \`📄 Transcrição de **#\${ticketChannel.name}** gerada com sucesso:\`,
        files: [file],
      });
    }

    if (action === 'syntax_ticket_close' || isLegacyClose) {
      await interaction.reply({
        content: \`🔒 Encerrando \${ticketChannel} e excluindo este canal em ${config.closeCountdownSeconds} segundos...\`,
        flags: MessageFlags.Ephemeral,
      });

      await ticketChannel
        .send({
          content: \`🔒 Atendimento encerrado por \${interaction.user}. Este canal será excluído em ${config.closeCountdownSeconds} segundos...\`,
        })
        .catch(() => null);

      if (LOG_CHANNEL_ID) {
        const file = await generateTranscriptAttachment(ticketChannel);
        const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
          await logChannel.send({
            content: \`🔒 Ticket #\${ticketChannel.name} encerrado por \${interaction.user.tag}\`,
            files: [file],
          });
        }
      }

      setTimeout(async () => {
        await ticketChannel.delete().catch(() => null);
      }, ${config.closeCountdownSeconds * 1000});
    }
  }
});

if (!TOKEN || TOKEN === 'MY_DISCORD_BOT_TOKEN' || TOKEN === 'SEU_TOKEN_AQUI') {
  console.error('[SYNTAX BOT] Erro: DISCORD_TOKEN ausente ou inválido no .env.');
  process.exit(1);
}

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
    envExtras.push('# ID do servidor Discord (opcional, para registrar comandos instantaneamente)');
    envExtras.push('GUILD_ID="000000000000000000"');
  }
  if (hardening.generateTranscript) {
    envExtras.push('# Canal privado da equipe para logs, transcrições e controles');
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
    "build": "echo \\"Bot ready for tsx\\"",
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

## 3. Controles Exclusivos da Equipe

- Os membros veem **apenas a embed** dentro do ticket (sem nenhum botão).
- A equipe digita \`/staff\` dentro do ticket para abrir os botões privados (**Assumir Ticket**, **Salvar Transcrição**, **${config.closeButtonLabel}**) visíveis somente para a Staff.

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
