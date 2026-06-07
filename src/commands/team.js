const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const {
  getTeamByName,
  getUserTeam,
  updateTeamName,
  updateTeamViceCaptain,
  clearTeamViceCaptain,
} = require('../database/teams');
const { listMembers, removeMember, getTeamMember } = require('../database/members');
const { isAdmin } = require('../utils/permissions');
const { rosterEmbed, teamInfoEmbed, errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { removeTeamRoleFromUser, syncMemberRoles, syncTeamRoles } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('team')
    .setDescription('Team commands.')
    .addSubcommand(s => s.setName('roster').setDescription('Show a team roster.').addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)))
    .addSubcommand(s => s.setName('info').setDescription('Show team info.').addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)))
    .addSubcommand(s => s.setName('kick').setDescription('Kick a member from your team.').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
    .addSubcommand(s => s.setName('disband').setDescription('Disband your team.'))
    .addSubcommand(s => s.setName('rename').setDescription('Rename your team.').addStringOption(o => o.setName('new_name').setDescription('New name').setRequired(true).setMaxLength(50)))
    .addSubcommand(s => s.setName('set-vice-captain').setDescription('Set your team vice captain.').addUserOption(o => o.setName('user').setDescription('Main team member').setRequired(true)))
    .addSubcommand(s => s.setName('remove-vice-captain').setDescription('Remove your current vice captain.')),

  async execute(interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === 'roster' || sub === 'info') {
      const teamName = interaction.options.getString('team_name', true);
      const team = getTeamByName(interaction.guildId, teamName);
      if (!team) return interaction.reply({ embeds: [errorEmbed('Team not found.')], ephemeral: true });
      const role = team.role_id ? await interaction.guild.roles.fetch(team.role_id).catch(() => null) : null;
      const members = listMembers(team.id);
      return interaction.reply({ embeds: [sub === 'roster' ? rosterEmbed(team, members, role) : teamInfoEmbed(team, members, role)] });
    }

    const admin = isAdmin(interaction.member);
    const ownTeam = getUserTeam(interaction.guildId, interaction.user.id);
    const isCaptain = ownTeam && ownTeam.captain_id === interaction.user.id;
    if (!admin && !isCaptain) return interaction.reply({ embeds: [errorEmbed('Only captains or admins can use this command.')], ephemeral: true });

    if (sub === 'kick') {
      const target = interaction.options.getUser('user', true);
      const targetTeam = getUserTeam(interaction.guildId, target.id);
      if (!targetTeam) return interaction.reply({ embeds: [errorEmbed('That user is not on a team.')], ephemeral: true });
      if (!admin && targetTeam.id !== ownTeam.id) return interaction.reply({ embeds: [errorEmbed('You can only kick members from your own team.')], ephemeral: true });
      if (target.id === interaction.user.id) return interaction.reply({ embeds: [errorEmbed('You cannot kick yourself.')], ephemeral: true });
      if (targetTeam.captain_id === target.id) return interaction.reply({ embeds: [errorEmbed('You cannot kick a captain. Admins should delete the team or transfer captain first.')], ephemeral: true });

      await removeTeamRoleFromUser(interaction.guild, target.id, targetTeam.id).catch(() => null);
      removeMember(target.id);
      await syncMemberRoles(interaction.guild, target.id).catch(() => null);

      await logAction(interaction.client, interaction.guildId, 'Member Kicked', `<@${target.id}> was removed from **${targetTeam.name}** by <@${interaction.user.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Member Kicked', `Removed <@${target.id}> from **${targetTeam.name}**.`)] });
    }

    if (sub === 'disband') {
      const team = ownTeam;
      if (!team) return interaction.reply({ embeds: [errorEmbed('You are not on a team.')], ephemeral: true });
      if (!admin && team.captain_id !== interaction.user.id) return interaction.reply({ embeds: [errorEmbed('Only the captain can disband this team.')], ephemeral: true });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`team_disband_confirm:${team.id}`).setLabel('Confirm Disband').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('cancel_action').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
      );
      return interaction.reply({ embeds: [errorEmbed(`Are you sure you want to disband **${team.name}**? This cannot be undone.`)], components: [row], ephemeral: true });
    }

    if (sub === 'rename') {
      const newName = interaction.options.getString('new_name', true).trim();
      const team = ownTeam;
      if (!team) return interaction.reply({ embeds: [errorEmbed('You are not on a team.')], ephemeral: true });
      if (!admin && team.captain_id !== interaction.user.id) return interaction.reply({ embeds: [errorEmbed('Only the captain can rename this team.')], ephemeral: true });
      if (getTeamByName(interaction.guildId, newName)) return interaction.reply({ embeds: [errorEmbed('A team with that name already exists.')], ephemeral: true });
      updateTeamName(team.id, newName);
      await logAction(interaction.client, interaction.guildId, 'Team Renamed', `**${team.name}** was renamed to **${newName}** by <@${interaction.user.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Team Renamed', `Renamed **${team.name}** to **${newName}**.`)] });
    }

    if (sub === 'set-vice-captain') {
      const team = ownTeam;
      const target = interaction.options.getUser('user', true);
      if (!team) return interaction.reply({ embeds: [errorEmbed('You are not on a team.')], ephemeral: true });
      if (!admin && team.captain_id !== interaction.user.id) return interaction.reply({ embeds: [errorEmbed('Only the captain can set the vice captain.')], ephemeral: true });
      if (target.id === team.captain_id) return interaction.reply({ embeds: [errorEmbed('The captain cannot also be vice captain.')], ephemeral: true });
      const targetMember = getTeamMember(team.id, target.id);
      if (!targetMember) return interaction.reply({ embeds: [errorEmbed('That user is not on your team.')], ephemeral: true });
      if (targetMember.status !== 'main') return interaction.reply({ embeds: [errorEmbed('Only main members can become vice captain.')], ephemeral: true });

      const oldVice = team.vice_captain_id;
      updateTeamViceCaptain(team.id, target.id);
      if (oldVice) await syncMemberRoles(interaction.guild, oldVice).catch(() => null);
      await syncMemberRoles(interaction.guild, target.id).catch(() => null);
      await logAction(interaction.client, interaction.guildId, 'Vice Captain Set', `<@${target.id}> is now vice captain of **${team.name}**.`);
      return interaction.reply({ embeds: [successEmbed('Vice Captain Set', `<@${target.id}> is now vice captain of **${team.name}**.`)], ephemeral: true });
    }

    if (sub === 'remove-vice-captain') {
      const team = ownTeam;
      if (!team) return interaction.reply({ embeds: [errorEmbed('You are not on a team.')], ephemeral: true });
      if (!team.vice_captain_id) return interaction.reply({ embeds: [errorEmbed('Your team does not have a vice captain.')], ephemeral: true });
      const oldVice = team.vice_captain_id;
      clearTeamViceCaptain(team.id);
      await syncMemberRoles(interaction.guild, oldVice).catch(() => null);
      await syncTeamRoles(interaction.guild, team.id).catch(() => null);
      await logAction(interaction.client, interaction.guildId, 'Vice Captain Removed', `<@${oldVice}> is no longer vice captain of **${team.name}**.`);
      return interaction.reply({ embeds: [successEmbed('Vice Captain Removed', `<@${oldVice}> is no longer vice captain of **${team.name}**.`)], ephemeral: true });
    }
  },
};
