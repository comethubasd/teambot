const { SlashCommandBuilder } = require('discord.js');
const { getTeamByCaptain } = require('../database/teams');
const { cancelInvite } = require('../database/invites');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('cancel-invite')
    .setDescription('Cancel an invite to your team.')
    .addUserOption(o => o.setName('user').setDescription('Invited user').setRequired(true)),
  async execute(interaction) {
    const target = interaction.options.getUser('user', true);
    const team = getTeamByCaptain(interaction.guildId, interaction.user.id);
    if (!team) return interaction.reply({ embeds: [errorEmbed('Only a captain can cancel invites.')], ephemeral: true });
    cancelInvite(team.id, target.id);
    await logAction(interaction.client, interaction.guildId, 'Invite Cancelled', `<@${interaction.user.id}> cancelled invite for <@${target.id}> to **${team.name}**.`);
    return interaction.reply({ embeds: [successEmbed('Invite Cancelled', `Cancelled invite for <@${target.id}>.`)], ephemeral: true });
  },
};
