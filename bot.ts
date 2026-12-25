/// <reference types="node" />
import 'dotenv/config';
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
  StringSelectMenuOptionBuilder,
} from 'discord.js';

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages],
});

const TOKEN = process.env.DISCORD_TOKEN;
const TICKET_CHANNEL_ID = process.env.TICKET_CHANNEL_ID || '';
const CATEGORY_ID = process.env.TICKET_CATEGORY_ID || '';
const STAFF_ROLE_ID = process.env.STAFF_ROLE_ID || '';

const LOGO_URL = process.env.LOGO_URL || '';
const BANNER_URL = process.env.BANNER_URL || '';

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

function buildPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(0x59ff4d)
    .setTitle('ATENDIMENTO SYNTAX STUDIO')
    .setDescription(
      'Precisa de ajuda ou quer iniciar um projeto com a **Syntax Studio**?\nSelecione abaixo o setor correspondente ao seu atendimento e aguarde um membro da equipe responder.'
    )
    .setFooter({ text: 'Syntax Studio • Commercial • Client Care • Technical' });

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

client.once('ready', async () => {
  console.log(`[SYNTAX BOT] Online como ${client.user?.tag}`);

  if (process.env.SEND_PANEL === '1' && TICKET_CHANNEL_ID) {
    const channel = await client.channels.fetch(TICKET_CHANNEL_ID).catch(() => null);
    if (channel && channel.isTextBased() && 'send' in channel) {
      await channel.send(buildPanelPayload());
      console.log('[SYNTAX BOT] Painel de tickets enviado com sucesso.');
    }
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isStringSelectMenu() && interaction.customId === 'syntax_ticket_select') {
    const selected = TICKET_OPTIONS.find((opt) => opt.value === interaction.values[0]);
    if (!selected || !interaction.guild) return;

    await interaction.deferReply({ ephemeral: true });

    const channelName = `${selected.prefix}-${sanitizeChannelPart(interaction.user.username)}`;
    const channels = await interaction.guild.channels.fetch();
    const existing = channels.find((c) => c && c.name === channelName);

    if (existing) {
      return interaction.editReply({
        content: `Você já possui um atendimento aberto em ${existing}.`,
      });
    }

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
      topic: `owner:${interaction.user.id} | sector:${selected.value}`,
      permissionOverwrites,
    });

    const staffMention = STAFF_ROLE_ID ? `<@&${STAFF_ROLE_ID}>` : 'nossa equipe';

    const ticketEmbed = new EmbedBuilder()
      .setColor(0x59ff4d)
      .setTitle(`${selected.emoji} ${selected.label.toUpperCase()}`)
      .setDescription(
        `Olá ${interaction.user}, seu atendimento foi aberto com sucesso.\n\n**Para agilizar, informe:**\n• Seu nome e empresa/projeto;\n• O que você precisa construir ou resolver;\n• Prazo desejado (se houver).\n\nNossa equipe (${staffMention}) irá responder em breve.`
      )
      .setFooter({ text: 'Syntax Studio • Atendimento Privado' })
      .setTimestamp();

    if (LOGO_URL) ticketEmbed.setThumbnail(LOGO_URL);

    const closeBtn = new ButtonBuilder()
      .setCustomId('syntax_ticket_close')
      .setLabel('Fechar Ticket')
      .setStyle(ButtonStyle.Danger)
      .setEmoji('🔒');

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(closeBtn);

    await ticketChannel.send({
      content: STAFF_ROLE_ID
        ? `${interaction.user} | <@&${STAFF_ROLE_ID}>`
        : `${interaction.user}`,
      embeds: [ticketEmbed],
      components: [row],
    });

    return interaction.editReply({
      content: `✅ Seu ticket foi aberto em ${ticketChannel}`,
    });
  }

  if (interaction.isButton() && interaction.customId === 'syntax_ticket_close') {
    const member = interaction.guild
      ? await interaction.guild.members.fetch(interaction.user.id).catch(() => null)
      : null;
    const isStaff = STAFF_ROLE_ID
      ? (member?.roles.cache.has(STAFF_ROLE_ID) ?? false)
      : false;
    const isAdmin = member?.permissions.has(PermissionFlagsBits.ManageChannels) ?? false;
    const isOwner =
      interaction.channel &&
      'topic' in interaction.channel &&
      interaction.channel.topic?.includes(`owner:${interaction.user.id}`);

    if (!isStaff && !isAdmin && !isOwner) {
      return interaction.reply({
        content: 'Apenas o autor do ticket ou a equipe de atendimento pode encerrar este canal.',
        ephemeral: true,
      });
    }

    await interaction.reply({
      content: '🔒 Encerrando atendimento e excluindo este canal em 5 segundos...',
    });

    setTimeout(async () => {
      if (interaction.channel && 'delete' in interaction.channel) {
        await interaction.channel.delete().catch(() => null);
      }
    }, 5000);
  }
});

if (!TOKEN) {
  console.error('[SYNTAX BOT] Erro: variável de ambiente DISCORD_TOKEN não definida.');
  process.exit(1);
}

client.login(TOKEN);
