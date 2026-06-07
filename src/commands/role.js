const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getTeamByCaptain, updateTeamRole } = require('../database/teams');
const { getSettings } = require('../database/settings');
const { errorEmbed, successEmbed, rolePanelEmbed } = require('../utils/embeds');
const { botCanManageRoles, canBotManageRole, placeRoleAboveMemberRole, parseHexColor } = require('../utils/roleUtils');
const { logAction } = require('../utils/logger');
const { syncTeamRoleToAllMembers, syncTeamRoles } = require('../utils/memberRoleSync');

function rolePanelRows(guild) {
  const supportsGradient = guild.features.includes('ENHANCED_ROLE_COLORS');
  const supportsIcons = guild.features.includes('ROLE_ICONS');
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('role_edit_name').setLabel('Edit Name').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('role_edit_color').setLabel('Edit Solid Color').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('role_preview').setLabel('Preview Role').setStyle(ButtonStyle.Secondary),
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('role_edit_gradient').setLabel('Edit Gradient').setStyle(ButtonStyle.Primary).setDisabled(!supportsGradient),
      new ButtonBuilder().setCustomId('role_edit_icon').setLabel('Edit Icon').setStyle(ButtonStyle.Primary).setDisabled(!supportsIcons),
      new ButtonBuilder().setCustomId('role_give_to_team').setLabel('Give Role to Team').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('role_close').setLabel('Close').setStyle(ButtonStyle.Secondary),
    ),
  ];
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('role')
    .setDescription('Team role commands.')
    .addSubcommand(s => s.setName('create').setDescription('Create your team role.').addStringOption(o => o.setName('name').setDescription('Role name').setRequired(true).setMaxLength(100)))
    .addSubcommand(s => s.setName('panel').setDescription('Open the team role editor GUI.')),
  async execute(interaction) {
    const sub = interaction.options.getSubcommand();
    const team = getTeamByCaptain(interaction.guildId, interaction.user.id);
    if (!team) return interaction.reply({ embeds: [errorEmbed('Only a team captain can use this command.')], ephemeral: true });
    if (!botCanManageRoles(interaction.guild)) return interaction.reply({ embeds: [errorEmbed('I need Manage Roles permission.')], ephemeral: true });

    if (sub === 'create') {
      const settings = getSettings(interaction.guildId);
      if (!settings.member_role_id) return interaction.reply({ embeds: [errorEmbed('No base member role is set. An admin must run /member-role first.')], ephemeral: true });
      if (team.role_id) {
        const existing = await interaction.guild.roles.fetch(team.role_id).catch(() => null);
        if (existing) return interaction.reply({ embeds: [errorEmbed(`Your team already has a role: <@&${existing.id}>.`)], ephemeral: true });
      }
      const name = interaction.options.getString('name', true);
      try {
        const role = await interaction.guild.roles.create({ name, reason: `Team role for ${team.name}` });
        await placeRoleAboveMemberRole(interaction.guild, role);
        updateTeamRole(team.id, role.id);
        await syncTeamRoleToAllMembers(interaction.guild, team.id).catch(() => null);
        await syncTeamRoles(interaction.guild, team.id).catch(() => null);
        await logAction(interaction.client, interaction.guildId, 'Team Role Created', `<@${interaction.user.id}> created <@&${role.id}> for **${team.name}**.`);
        return interaction.reply({ embeds: [successEmbed('Team Role Created', `Created <@&${role.id}> for **${team.name}**.`)], ephemeral: true });
      } catch (error) {
        console.error(error);
        return interaction.reply({ embeds: [errorEmbed(error.message || 'Could not create the role.')], ephemeral: true });
      }
    }

    if (sub === 'panel') {
      if (!team.role_id) return interaction.reply({ embeds: [errorEmbed('Your team does not have a role yet. Use /role create first.')], ephemeral: true });
      const role = await interaction.guild.roles.fetch(team.role_id).catch(() => null);
      if (!role) return interaction.reply({ embeds: [errorEmbed('Your saved team role was deleted. Use /role create to make a new one.')], ephemeral: true });
      if (!canBotManageRole(interaction.guild, role)) return interaction.reply({ embeds: [errorEmbed('My highest role must be above your team role before I can edit it.')], ephemeral: true });
      return interaction.reply({ embeds: [rolePanelEmbed(team, role, interaction.guild)], components: rolePanelRows(interaction.guild), ephemeral: true });
    }
  },
  rolePanelRows,
};
