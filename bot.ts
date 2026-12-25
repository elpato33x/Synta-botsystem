/// <reference types="node" />
import 'dotenv/config';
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

const TOKEN = process.env.DISCORD_TOKEN?.trim().replace(/^Bot\s+/i, '') || '';
const TICKET_CHANNEL_ID = process.env.TICKET_CHANNEL_ID?.trim() || '';
const CATEGORY_ID = process.env.TICKET_CATEGORY_ID?.trim() || '';
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID?.trim() || '';
const GUILD_ID = process.env.GUILD_ID?.trim() || '';
const LOG_CHANNEL_ID = process.env.LOG_CHANNEL_ID?.trim() || '';

const LOGO_URL = process.env.LOGO_URL?.trim() || '';
const BANNER_URL = process.env.BANNER_URL?.trim() || '';

const TICKET_OPTIONS = [
  {
    label: 'Orçamento / Projeto',
    description: 'Sites, Web Apps, SaaS, dashboards e automações com IA',
    value: 'orcamento',
    emoji: '💻',
    prefix: 'orcamento',
  },
  {
    label: 'Suporte Técnico',
    description: 'Ajustes, manutenção e acompanhamento de projetos ativos',
    value: 'suporte',
    emoji: '🛠️',
    prefix: 'suporte',
  },
  {
    label: 'Financeiro',
    description: 'Pagamentos, faturas, contratos e comprovantes',
    value: 'financeiro',
    emoji: '💳',
    prefix: 'financeiro',
  },
  {
    label: 'Parcerias & Comercial',
    description: 'Propostas, indicações e negócios B2B',
    value: 'parcerias',
    emoji: '🤝',
    prefix: 'parcerias',
  },
  {
    label: 'Privacidade / LGPD',
    description: 'Acesso, correção ou exclusão de dados pessoais',
    value: 'lgpd',
    emoji: '🛡️',
    prefix: 'lgpd',
  },
];

let ticketSequence = 0;

function sanitizeChannelPart(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 42) || 'usuario'
  );
}

function isStaffMember(member: GuildMember | null): boolean {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
  if (member.permissions.has(PermissionFlagsBits.ManageChannels)) return true;
  if (STAFF_ROLE_ID && member.roles.cache.has(STAFF_ROLE_ID)) return true;
  return false;
}

function buildStaffActionRow(channelId: string) {
  const claimBtn = new ButtonBuilder()
    .setCustomId(`syntax_ticket_claim:${channelId}`)
    .setLabel('Assumir Ticket')
    .setStyle(ButtonStyle.Primary);

  const transcriptBtn = new ButtonBuilder()
    .setCustomId(`syntax_ticket_transcript:${channelId}`)
    .setLabel('Salvar Transcrição')
    .setStyle(ButtonStyle.Secondary);

  const closeBtn = new ButtonBuilder()
    .setCustomId(`syntax_ticket_close:${channelId}`)
    .setLabel('Fechar Ticket')
    .setStyle(ButtonStyle.Danger);

  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    claimBtn,
    transcriptBtn,
    closeBtn
  );
}

function buildPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(0x59ff4d)
    .setAuthor({
      name: 'Syntax Studio • Central de Atendimento',
      iconURL: LOGO_URL || undefined,
    })
    .setTitle('ATENDIMENTO SYNTAX STUDIO')
    .setDescription(
      'Precisa de ajuda ou quer iniciar um projeto com a **Syntax Studio**?\nSelecione abaixo o setor correspondente ao seu atendimento e aguarde um membro da equipe responder.'
    )
    .setFooter({ text: 'Syntax Studio • Central de Atendimento Oficial' })
    .setTimestamp();

  if (LOGO_URL) embed.setThumbnail(LOGO_URL);
  if (BANNER_URL) embed.setImage(BANNER_URL);

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('syntax_ticket_select')
    .setPlaceholder('Selecione o motivo do contato')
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
            `[${m.createdAt.toISOString()}] ${m.author.tag}: ${
              m.content || m.embeds[0]?.title || '[embed/anexo]'
            }`
        )
    : ['Sem mensagens registradas.'];

  const buffer = Buffer.from(lines.join('\n'), 'utf-8');
  return new AttachmentBuilder(buffer, {
    name: `transcript-${channel.name}.txt`,
  });
}

client.once('clientReady', async () => {
  console.log(`[SYNTAX BOT] Online como ${client.user?.tag}`);
  console.log('[SYNTAX BOT] Modo ativo: embed limpa sem botões para membros (controle via /staff).');

  // Registra comando /staff (visível apenas para Equipe / Administradores)
  if (client.application) {
    const staffCmd = new SlashCommandBuilder()
      .setName('staff')
      .setDescription('Abre o painel privado de controle do ticket (Assumir, Transcrição e Fechar)')
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages);

    const rest = new REST({ version: '10' }).setToken(TOKEN);
    try {
      if (GUILD_ID) {
        await rest.put(
          Routes.applicationGuildCommands(client.application.id, GUILD_ID),
          { body: [staffCmd.toJSON()] }
        );
      } else {
        await rest.put(Routes.applicationCommands(client.application.id), {
          body: [staffCmd.toJSON()],
        });
      }
      console.log('[SYNTAX BOT] Comando /staff registrado com sucesso.');
    } catch (err) {
      console.error('[SYNTAX BOT] Falha ao registrar comando /staff:', err);
    }
  }

  if (process.env.SEND_PANEL === '1' && TICKET_CHANNEL_ID) {
    const channel = await client.channels.fetch(TICKET_CHANNEL_ID).catch(() => null);
    if (channel && channel.isTextBased() && 'send' in channel) {
      await channel.send(buildPanelPayload());
      console.log('[SYNTAX BOT] Painel de tickets enviado com sucesso.');
    }
  }
});

client.on('interactionCreate', async (interaction) => {
  // Comando /staff dentro de um canal de ticket (resposta ephemeral: membro NÃO vê)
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
        content: 'Use `/staff` dentro de um canal de ticket ativo.',
        flags: MessageFlags.Ephemeral,
      });
    }

    return interaction.reply({
      content: `Painel privado da equipe para <#${interaction.channel.id}>:`,
      components: [buildStaffActionRow(interaction.channel.id)],
      flags: MessageFlags.Ephemeral,
    });
  }

  // Abertura de ticket pelo dropdown
  if (interaction.isStringSelectMenu() && interaction.customId === 'syntax_ticket_select') {
    const selected = TICKET_OPTIONS.find((opt) => opt.value === interaction.values[0]);
    if (!selected || !interaction.guild) return;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const channelName = `${selected.prefix}-${sanitizeChannelPart(interaction.user.username)}`;
    const channels = await interaction.guild.channels.fetch();
    const existing = channels.find((c) => c && c.name === channelName);

    if (existing) {
      return interaction.editReply({
        content: `Você já possui um atendimento aberto em ${existing}.`,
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
      topic: `owner:${interaction.user.id} | sector:${selected.value} | ticket:${ticketNumber}`,
      permissionOverwrites,
    });

    const staffMention = STAFF_ROLE_ID ? `<@&${STAFF_ROLE_ID}>` : 'Equipe';

    const ticketEmbed = new EmbedBuilder()
      .setColor(0x59ff4d)
      .setAuthor({
        name: `${interaction.user.username} • Solicitante`,
        iconURL: LOGO_URL || interaction.user.displayAvatarURL(),
      })
      .setTitle(`${selected.emoji} Ticket #${ticketNumber} • ${selected.label}`)
      .setDescription(
        `Olá ${interaction.user}, atendimento de **${selected.label}**.\nInforme seu nome ou empresa, os detalhes da solicitação e o prazo desejado.`
      )
      .addFields(
        { name: 'Solicitante', value: `${interaction.user}`, inline: true },
        { name: 'Setor', value: selected.label, inline: true },
        { name: 'Abertura', value: `<t:${openedUnix}:f>`, inline: true }
      )
      .setFooter({ text: 'Syntax Studio • Central de Atendimento Oficial' })
      .setTimestamp();

    if (LOGO_URL) ticketEmbed.setThumbnail(LOGO_URL);
    if (BANNER_URL) ticketEmbed.setImage(BANNER_URL);

    // Envia APENAS a embed pública — ZERO botões visíveis para o membro!
    const sentMsg = await ticketChannel.send({
      content: `${interaction.user} ${staffMention}`,
      embeds: [ticketEmbed],
    });

    // Atualiza topic com o ID da mensagem da embed para permitir editar ao assumir
    await ticketChannel
      .setTopic(
        `owner:${interaction.user.id} | sector:${selected.value} | ticket:${ticketNumber} | msg:${sentMsg.id}`
      )
      .catch(() => null);

    // Se houver canal privado da equipe (LOG_CHANNEL_ID), envia os botões de controle lá também
    if (LOG_CHANNEL_ID) {
      const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
      if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
        const staffCard = new EmbedBuilder()
          .setColor(0x59ff4d)
          .setTitle(`Novo Ticket #${ticketNumber} • ${selected.label}`)
          .setDescription(
            `Canal: ${ticketChannel}\nSolicitante: ${interaction.user}\nUse os botões abaixo ou digite \`/staff\` no ticket.`
          )
          .setTimestamp();

        await logChannel.send({
          embeds: [staffCard],
          components: [buildStaffActionRow(ticketChannel.id)],
        });
      }
    }

    return interaction.editReply({
      content: `✅ Seu ticket foi aberto em ${ticketChannel}`,
    });
  }

  // Botões exclusivos da Staff (Assumir, Salvar Transcrição, Fechar Ticket)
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

    if (!isStaffMember(member)) {
      return interaction.reply({
        content: 'Apenas membros da equipe de atendimento podem executar esta ação.',
        flags: MessageFlags.Ephemeral,
      });
    }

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

    // 1. Assumir Ticket
    if (action === 'syntax_ticket_claim') {
      const msgMatch = ticketChannel.topic?.match(/msg:(\d+)/);
      if (msgMatch) {
        const msg = await ticketChannel.messages.fetch(msgMatch[1]).catch(() => null);
        if (msg && msg.embeds[0]) {
          const updatedEmbed = EmbedBuilder.from(msg.embeds[0]);
          const existingFields = updatedEmbed.data.fields || [];
          const hasOwnerField = existingFields.some((f) => f.name === 'Responsável');
          if (!hasOwnerField) {
            updatedEmbed.addFields({
              name: 'Responsável',
              value: `${interaction.user}`,
              inline: true,
            });
            await msg.edit({ embeds: [updatedEmbed] }).catch(() => null);
          }
        }
      }

      await ticketChannel.send({
        content: `✅ Atendimento assumido por ${interaction.user}.`,
      });

      return interaction.reply({
        content: `Você assumiu o ticket ${ticketChannel}.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    // 2. Salvar Transcrição
    if (action === 'syntax_ticket_transcript') {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      const file = await generateTranscriptAttachment(ticketChannel);

      if (LOG_CHANNEL_ID) {
        const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
          await logChannel.send({
            content: `📄 Transcrição salva de #${ticketChannel.name} por ${interaction.user}`,
            files: [file],
          });
        }
      }

      return interaction.editReply({
        content: `📄 Transcrição de **#${ticketChannel.name}** gerada com sucesso:`,
        files: [file],
      });
    }

    // 3. Fechar Ticket (somente Staff!)
    if (action === 'syntax_ticket_close' || isLegacyClose) {
      await interaction.reply({
        content: `🔒 Encerrando ${ticketChannel} e excluindo o canal em 5 segundos...`,
        flags: MessageFlags.Ephemeral,
      });

      await ticketChannel
        .send({
          content: `🔒 Atendimento encerrado por ${interaction.user}. Este canal será excluído em 5 segundos...`,
        })
        .catch(() => null);

      if (LOG_CHANNEL_ID) {
        const file = await generateTranscriptAttachment(ticketChannel);
        const logChannel = await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (logChannel && logChannel.isTextBased() && 'send' in logChannel) {
          await logChannel.send({
            content: `🔒 Ticket #${ticketChannel.name} encerrado por ${interaction.user.tag}`,
            files: [file],
          });
        }
      }

      setTimeout(async () => {
        await ticketChannel.delete().catch(() => null);
      }, 5000);
    }
  }
});

if (!TOKEN || TOKEN === 'MY_DISCORD_BOT_TOKEN' || TOKEN === 'SEU_TOKEN_AQUI') {
  console.error(
    '[SYNTAX BOT] Erro: DISCORD_TOKEN ausente ou ainda com valor de exemplo no .env.'
  );
  process.exit(1);
}

client.login(TOKEN);
