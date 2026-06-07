const { SlashCommandBuilder, ChannelType, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getTeamByName, getUserTeam, updateTeamDivision, largestTeamSize } = require('../database/teams');
const { getMember, promoteMember, removeMember } = require('../database/members');
const { setLogChannel, setMaxMembers } = require('../database/settings');
const { requireAdmin } = require('../utils/permissions');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { removeTeamRoleFromUser, syncMemberRoles, syncTeamRoles } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('admin')
    .setDescription('Admin team commands.')
    .addSubcommand(s => s.setName('delete-team').setDescription('Delete any team.').addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)))
    .addSubcommand(s => s.setName('remove-member').setDescription('Remove a user from their team.').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
    .addSubcommand(s => s.setName('set-division').setDescription('Set team division.').addStringOption(o => o.setName('team_name').setDescription('Team name').setRequired(true).setAutocomplete(true)).addStringOption(o => o.setName('division').setDescription('Division').setRequired(true).addChoices({ name: 'D1', value: 'D1' }, { name: 'D2', value: 'D2' }, { name: 'D3', value: 'D3' })))
    .addSubcommand(s => s.setName('force-main').setDescription('Make a pending member main now.').addUserOption(o => o.setName('user').setDescription('User').setRequired(true)))
    .addSubcommand(s => s.setName('set-max-members').setDescription('Set max team members.').addIntegerOption(o => o.setName('number').setDescription('Max members').setRequired(true).setMinValue(1).setMaxValue(50)))
    .addSubcommand(s => s.setName('set-log-channel').setDescription('Set team log channel.').addChannelOption(o => o.setName('channel').setDescription('Log channel').setRequired(true).addChannelTypes(ChannelType.GuildText))),

  async execute(interaction) {
    if (!requireAdmin(interaction)) return interaction.reply({ embeds: [errorEmbed('Administrator permission is required.')], ephemeral: true });
    const sub = interaction.options.getSubcommand();

    if (sub === 'delete-team') {
      const team = getTeamByName(interaction.guildId, interaction.options.getString('team_name', true));
      if (!team) return interaction.reply({ embeds: [errorEmbed('Team not found.')], ephemeral: true });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`admin_delete_team_confirm:${team.id}`).setLabel('Confirm Delete Team').setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId('cancel_action').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
      );
      return interaction.reply({ embeds: [errorEmbed(`Are you sure you want to delete **${team.name}**? This cannot be undone.`)], components: [row], ephemeral: true });
    }

    if (sub === 'remove-member') {
      const target = interaction.options.getUser('user', true);
      const team = getUserTeam(interaction.guildId, target.id);
      if (!team) return interaction.reply({ embeds: [errorEmbed('That user is not on a team.')], ephemeral: true });
      if (team.captain_id === target.id) {
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`admin_remove_captain_confirm:${target.id}`).setLabel('Confirm Remove Captain').setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId('cancel_action').setLabel('Cancel').setStyle(ButtonStyle.Secondary),
        );
        return interaction.reply({ embeds: [errorEmbed(`<@${target.id}> is captain of **${team.name}**. Removing them will leave the team without a captain until you transfer or delete it. Confirm?`)], components: [row], ephemeral: true });
      }
      await removeTeamRoleFromUser(interaction.guild, target.id, team.id).catch(() => null);
      removeMember(target.id);
      await syncMemberRoles(interaction.guild, target.id).catch(() => null);
      await logAction(interaction.client, interaction.guildId, 'Member Removed', `<@${target.id}> was removed from **${team.name}** by admin <@${interaction.user.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Member Removed', `Removed <@${target.id}> from **${team.name}**.`)], ephemeral: true });
    }

    if (sub === 'set-division') {
      const team = getTeamByName(interaction.guildId, interaction.options.getString('team_name', true));
      const division = interaction.options.getString('division', true);
      if (!team) return interaction.reply({ embeds: [errorEmbed('Team not found.')], ephemeral: true });
      updateTeamDivision(team.id, division);
      const result = await syncTeamRoles(interaction.guild, team.id).catch(() => ({ added: 0, removed: 0, failed: 0 }));
      await logAction(interaction.client, interaction.guildId, 'Division Changed', `**${team.name}** was moved to **${division}** by <@${interaction.user.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Division Updated', `**${team.name}** is now **${division}**. Synced roles: added ${result.added}, removed ${result.removed}, failed ${result.failed}.`)], ephemeral: true });
    }

    if (sub === 'force-main') {
      const target = interaction.options.getUser('user', true);
      const member = getMember(target.id);
      if (!member) return interaction.reply({ embeds: [errorEmbed('That user is not on a team.')], ephemeral: true });
      if (member.status === 'main') return interaction.reply({ embeds: [errorEmbed('That user is already a main member.')], ephemeral: true });
      promoteMember(target.id);
      await syncMemberRoles(interaction.guild, target.id).catch(() => null);
      await logAction(interaction.client, interaction.guildId, 'Force Main', `<@${target.id}> was made main by <@${interaction.user.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Member Updated', `<@${target.id}> is now a main member.`)], ephemeral: true });
    }

    if (sub === 'set-max-members') {
      const number = interaction.options.getInteger('number', true);
      const largest = largestTeamSize(interaction.guildId);
      if (number < largest) return interaction.reply({ embeds: [errorEmbed(`Cannot set max below the current largest team size: ${largest}.`)], ephemeral: true });
      setMaxMembers(interaction.guildId, number);
      await logAction(interaction.client, interaction.guildId, 'Max Members Changed', `Max team members set to **${number}** by <@${interaction.user.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Max Members Updated', `Max team members is now **${number}**.`)], ephemeral: true });
    }

    if (sub === 'set-log-channel') {
      const channel = interaction.options.getChannel('channel', true);
      setLogChannel(interaction.guildId, channel.id);
      await logAction(interaction.client, interaction.guildId, 'Log Channel Set', `Team logs will now post in <#${channel.id}>.`);
      return interaction.reply({ embeds: [successEmbed('Log Channel Set', `Team logs will now post in <#${channel.id}>.`)], ephemeral: true });
    }
  },
};
