const { SlashCommandBuilder } = require('discord.js');
const { getUserTeam } = require('../database/teams');
const { removeMember } = require('../database/members');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { removeTeamRoleFromUser, syncMemberRoles } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder().setName('leave-team').setDescription('Leave your current team.'),
  async execute(interaction) {
    const team = getUserTeam(interaction.guildId, interaction.user.id);
    if (!team) return interaction.reply({ embeds: [errorEmbed('You are not on a team.')], ephemeral: true });
    if (team.captain_id === interaction.user.id) return interaction.reply({ embeds: [errorEmbed('Captains must transfer captain or disband the team first.')], ephemeral: true });

    await removeTeamRoleFromUser(interaction.guild, interaction.user.id, team.id).catch(() => null);
    removeMember(interaction.user.id);
    await syncMemberRoles(interaction.guild, interaction.user.id).catch(() => null);

    await logAction(interaction.client, interaction.guildId, 'Member Left', `<@${interaction.user.id}> left **${team.name}**.`);
    return interaction.reply({ embeds: [successEmbed('Left Team', `You left **${team.name}**.`)], ephemeral: true });
  },
};
