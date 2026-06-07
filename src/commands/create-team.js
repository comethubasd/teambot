const { SlashCommandBuilder } = require('discord.js');
const { createTeam, getTeamByName, getUserTeam } = require('../database/teams');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { syncMemberRoles } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('create-team')
    .setDescription('Create a team.')
    .addStringOption(o => o.setName('name').setDescription('Team name').setRequired(true).setMaxLength(50)),
  async execute(interaction) {
    const name = interaction.options.getString('name', true).trim();
    if (!name) return interaction.reply({ embeds: [errorEmbed('Team name cannot be empty.')], ephemeral: true });
    if (getUserTeam(interaction.guildId, interaction.user.id)) return interaction.reply({ embeds: [errorEmbed('You are already on a team.')], ephemeral: true });
    if (getTeamByName(interaction.guildId, name)) return interaction.reply({ embeds: [errorEmbed('A team with that name already exists.')], ephemeral: true });
    try {
      const team = createTeam(interaction.guildId, name, interaction.user.id);
      await syncMemberRoles(interaction.guild, interaction.user.id).catch(() => null);
      await logAction(interaction.client, interaction.guildId, 'Team Created', `<@${interaction.user.id}> created **${team.name}**.`);
      return interaction.reply({ embeds: [successEmbed('Team Created', `Created **${team.name}** in **D3**. You are the captain.`)] });
    } catch (error) {
      if (String(error.message).includes('UNIQUE')) return interaction.reply({ embeds: [errorEmbed('A team with that name already exists.')], ephemeral: true });
      console.error(error);
      return interaction.reply({ embeds: [errorEmbed('Could not create the team.')], ephemeral: true });
    }
  },
};
