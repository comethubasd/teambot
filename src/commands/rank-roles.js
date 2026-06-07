const { SlashCommandBuilder } = require('discord.js');
const {
  setDivisionRole,
  setUnrankedRole,
  setCaptainRole,
  setViceCaptainRole,
  getSettings,
} = require('../database/settings');
const { getTeamByName } = require('../database/teams');
const { requireAdmin } = require('../utils/permissions');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { syncTeamRoles, syncMemberRoles, syncAllKnownAndUnrankedMembers } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('rank-roles')
    .setDescription('Set automatic D1/D2/D3, unranked, captain, and vice captain roles.')
    .addSubcommand(s => s
      .setName('set-division')
      .setDescription('Set the role for D1, D2, or D3 players.')
      .addStringOption(o => o.setName('division').setDescription('Division').setRequired(true).addChoices(
        { name: 'D1', value: 'D1' },
        { name: 'D2', value: 'D2' },
        { name: 'D3', value: 'D3' },
      ))
      .addRoleOption(o => o.setName('role').setDescription('Role for this division').setRequired(true)))
    .addSubcommand(s => s
      .setName('set-unranked')
      .setDescription('Set the role for users who are not on any team.')
      .addRoleOption(o => o.setName('role').setDescription('Unranked role').setRequired(true)))
    .addSubcommand(s => s
      .setName('set-captain')
      .setDescription('Set the captain role.')
      .addRoleOption(o => o.setName('role').setDescription('Captain role').setRequired(true)))
    .addSubcommand(s => s
      .setName('set-vice-captain')
      .setDescription('Set the vice captain role.')
      .addRoleOption(o => o.setName('role').setDescription('Vice captain role').setRequired(true)))
    .addSubcommand(s => s
      .setName('view')
      .setDescription('View the configured rank roles.'))
    .addSubcommand(s => s
      .setName('sync-player')
      .setDescription('Fix rank/captain/unranked roles for one user.')
      .addUserOption(o => o.setName('user').setDescription('User to sync').setRequired(true)))
    .addSubcommand(s => s
      .setName('sync-team')
      .setDescription('Fix rank/captain roles for every member on one team.')
      .addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)))
    .addSubcommand(s => s
      .setName('sync-all')
      .setDescription('Sync every server member. Non-team members get unranked.')),

  async execute(interaction) {
    if (!requireAdmin(interaction)) {
      return interaction.reply({ embeds: [errorEmbed('Administrator permission is required.')], ephemeral: true });
    }

    const sub = interaction.options.getSubcommand();

    if (sub === 'set-division') {
      const division = interaction.options.getString('division', true);
      const role = interaction.options.getRole('role', true);
      await interaction.deferReply({ ephemeral: true });
      setDivisionRole(interaction.guildId, division, role.id);
      const result = await syncAllKnownAndUnrankedMembers(interaction.guild).catch(() => ({ synced: 0, failed: 1 }));
      await logAction(interaction.client, interaction.guildId, 'Division Role Set', `${division} role set to <@&${role.id}> by <@${interaction.user.id}>.`);
      return interaction.editReply({ embeds: [successEmbed('Division Role Set', `${division} players will now use <@&${role.id}> automatically. Synced ${result.synced} member(s). Failed: ${result.failed}.`)] });
    }

    if (sub === 'set-unranked') {
      const role = interaction.options.getRole('role', true);
      await interaction.deferReply({ ephemeral: true });
      setUnrankedRole(interaction.guildId, role.id);
      const result = await syncAllKnownAndUnrankedMembers(interaction.guild).catch(() => ({ synced: 0, failed: 1 }));
      await logAction(interaction.client, interaction.guildId, 'Unranked Role Set', `Unranked role set to <@&${role.id}> by <@${interaction.user.id}>.`);
      return interaction.editReply({ embeds: [successEmbed('Unranked Role Set', `Users with no team will use <@&${role.id}> automatically. Synced ${result.synced} member(s). Failed: ${result.failed}.`)] });
    }

    if (sub === 'set-captain') {
      const role = interaction.options.getRole('role', true);
      await interaction.deferReply({ ephemeral: true });
      setCaptainRole(interaction.guildId, role.id);
      const result = await syncAllKnownAndUnrankedMembers(interaction.guild).catch(() => ({ synced: 0, failed: 1 }));
      await logAction(interaction.client, interaction.guildId, 'Captain Role Set', `Captain role set to <@&${role.id}> by <@${interaction.user.id}>.`);
      return interaction.editReply({ embeds: [successEmbed('Captain Role Set', `Team captains will use <@&${role.id}> automatically. Synced ${result.synced} member(s). Failed: ${result.failed}.`)] });
    }

    if (sub === 'set-vice-captain') {
      const role = interaction.options.getRole('role', true);
      await interaction.deferReply({ ephemeral: true });
      setViceCaptainRole(interaction.guildId, role.id);
      const result = await syncAllKnownAndUnrankedMembers(interaction.guild).catch(() => ({ synced: 0, failed: 1 }));
      await logAction(interaction.client, interaction.guildId, 'Vice Captain Role Set', `Vice captain role set to <@&${role.id}> by <@${interaction.user.id}>.`);
      return interaction.editReply({ embeds: [successEmbed('Vice Captain Role Set', `Team vice captains will use <@&${role.id}> automatically. Synced ${result.synced} member(s). Failed: ${result.failed}.`)] });
    }

    if (sub === 'view') {
      const settings = getSettings(interaction.guildId);
      const lines = [
        `D1: ${settings.d1_role_id ? `<@&${settings.d1_role_id}>` : 'Not set'}`,
        `D2: ${settings.d2_role_id ? `<@&${settings.d2_role_id}>` : 'Not set'}`,
        `D3: ${settings.d3_role_id ? `<@&${settings.d3_role_id}>` : 'Not set'}`,
        `Unranked: ${settings.unranked_role_id ? `<@&${settings.unranked_role_id}>` : 'Not set'}`,
        `Captain: ${settings.captain_role_id ? `<@&${settings.captain_role_id}>` : 'Not set'}`,
        `Vice Captain: ${settings.vice_captain_role_id ? `<@&${settings.vice_captain_role_id}>` : 'Not set'}`,
      ];
      return interaction.reply({ embeds: [successEmbed('Rank Roles', lines.join('\n'))], ephemeral: true });
    }

    if (sub === 'sync-player') {
      const user = interaction.options.getUser('user', true);
      const result = await syncMemberRoles(interaction.guild, user.id);
      return interaction.reply({ embeds: [successEmbed('Player Synced', `Synced <@${user.id}>. Added: ${result.added}. Removed: ${result.removed}. Failed: ${result.failed}.`)], ephemeral: true });
    }

    if (sub === 'sync-team') {
      const team = getTeamByName(interaction.guildId, interaction.options.getString('team_name', true));
      if (!team) return interaction.reply({ embeds: [errorEmbed('Team not found.')], ephemeral: true });
      const result = await syncTeamRoles(interaction.guild, team.id);
      return interaction.reply({ embeds: [successEmbed('Team Synced', `Synced **${team.name}**. Members: ${result.members}. Added: ${result.added}. Removed: ${result.removed}. Failed: ${result.failed}.`)], ephemeral: true });
    }

    if (sub === 'sync-all') {
      await interaction.deferReply({ ephemeral: true });
      const result = await syncAllKnownAndUnrankedMembers(interaction.guild);
      return interaction.editReply({ embeds: [successEmbed('Server Synced', `Synced ${result.synced} member(s). Failed: ${result.failed}.`)] });
    }
  },
};
