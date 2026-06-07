const { SlashCommandBuilder } = require('discord.js');
const { getActiveInviteByTeamName, markInviteDeclined } = require('../database/invites');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('decline')
    .setDescription('Decline a team invite.')
    .addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)),
  async execute(interaction) {
    const teamName = interaction.options.getString('team_name', true);
    const invite = getActiveInviteByTeamName(interaction.guildId, teamName, interaction.user.id);
    if (!invite) return interaction.reply({ embeds: [errorEmbed('No valid invite found for that team.')], ephemeral: true });
    markInviteDeclined(invite.id);
    await logAction(interaction.client, interaction.guildId, 'Invite Declined', `<@${interaction.user.id}> declined invite to **${invite.team_name}**.`);
    return interaction.reply({ embeds: [successEmbed('Invite Declined', `You declined the invite to **${invite.team_name}**.`)], ephemeral: true });
  },
};
