const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { listUserInvites } = require('../database/invites');
const { baseEmbed } = require('../utils/embeds');
const { discordTimestamp } = require('../utils/time');

module.exports = {
  data: new SlashCommandBuilder().setName('invites').setDescription('Show your pending team invites.'),
  async execute(interaction) {
    const invites = listUserInvites(interaction.guildId, interaction.user.id).slice(0, 5);
    if (!invites.length) return interaction.reply({ embeds: [baseEmbed('Invites', 'You have no pending team invites.')], ephemeral: true });
    const embed = baseEmbed('Your Team Invites')
      .setDescription(invites.map((i, idx) => `**${idx + 1}. ${i.team_name}** — ${i.division}\nCaptain: <@${i.captain_id}>\nExpires ${discordTimestamp(i.expires_at, 'R')}`).join('\n\n'));
    const rows = invites.map(i => new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`invite_accept:${i.id}`).setLabel(`Accept ${i.team_name}`.slice(0, 80)).setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`invite_decline:${i.id}`).setLabel(`Decline ${i.team_name}`.slice(0, 80)).setStyle(ButtonStyle.Danger),
    ));
    return interaction.reply({ embeds: [embed], components: rows, ephemeral: true });
  },
};
