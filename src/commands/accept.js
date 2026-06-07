const { SlashCommandBuilder } = require('discord.js');
const { getActiveInviteByTeamName, markInviteAccepted } = require('../database/invites');
const { getUserTeam } = require('../database/teams');
const { addMember, countMembers } = require('../database/members');
const { getSettings } = require('../database/settings');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { discordTimestamp } = require('../utils/time');
const { logAction } = require('../utils/logger');
const { syncMemberRoles, addTeamRoleToUser } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('accept')
    .setDescription('Accept a team invite.')
    .addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)),
  async execute(interaction) {
    const teamName = interaction.options.getString('team_name', true);
    if (getUserTeam(interaction.guildId, interaction.user.id)) return interaction.reply({ embeds: [errorEmbed('You are already on a team.')], ephemeral: true });
    const invite = getActiveInviteByTeamName(interaction.guildId, teamName, interaction.user.id);
    if (!invite) return interaction.reply({ embeds: [errorEmbed('No valid invite found for that team.')], ephemeral: true });
    const settings = getSettings(interaction.guildId);
    if (countMembers(invite.team_id) >= settings.max_team_members) return interaction.reply({ embeds: [errorEmbed('That team is full.')], ephemeral: true });
    const member = addMember(invite.team_id, interaction.user.id, 'pending_main');
    markInviteAccepted(invite.id);
    await addTeamRoleToUser(interaction.guild, interaction.user.id, invite.team_id).catch(() => null);
    await syncMemberRoles(interaction.guild, interaction.user.id).catch(() => null);
    await logAction(interaction.client, interaction.guildId, 'Invite Accepted', `<@${interaction.user.id}> joined **${invite.team_name}** as recently joined.`);
    return interaction.reply({ embeds: [successEmbed('Invite Accepted', `You joined **${invite.team_name}** as recently joined. You become main ${discordTimestamp(member.main_at, 'R')}.`)], ephemeral: true });
  },
};
