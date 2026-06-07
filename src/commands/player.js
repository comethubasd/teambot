const { SlashCommandBuilder } = require('discord.js');
const { getUserTeam } = require('../database/teams');
const { listMembers } = require('../database/members');
const { errorEmbed, successEmbed, rosterEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('player')
    .setDescription('Search a player and show their team, division, and full roster.')
    .addUserOption(o => o.setName('user').setDescription('Player to search').setRequired(true)),

  async execute(interaction) {
    const user = interaction.options.getUser('user', true);
    const team = getUserTeam(interaction.guildId, user.id);

    if (!team) {
      return interaction.reply({ embeds: [successEmbed('Player Search', `<@${user.id}> is not on a team. Division: **Unranked**.`)], ephemeral: false });
    }

    const members = listMembers(team.id);
    const role = team.role_id ? await interaction.guild.roles.fetch(team.role_id).catch(() => null) : null;
    const embed = rosterEmbed(team, members, role)
      .setTitle(`${user.username} Player Search`)
      .setDescription(`<@${user.id}> is on **${team.name}** in **${team.division}**.`);

    return interaction.reply({ embeds: [embed] });
  },
};
