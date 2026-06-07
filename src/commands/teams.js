const { SlashCommandBuilder } = require('discord.js');
const { listTeams } = require('../database/teams');
const { countMembers } = require('../database/members');
const { baseEmbed } = require('../utils/embeds');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('teams')
    .setDescription('List all teams.')
    .addStringOption(o => o.setName('division').setDescription('Filter by division').addChoices(
      { name: 'D1', value: 'D1' }, { name: 'D2', value: 'D2' }, { name: 'D3', value: 'D3' },
    )),
  async execute(interaction) {
    const division = interaction.options.getString('division');
    const teams = listTeams(interaction.guildId, division);
    if (!teams.length) return interaction.reply({ embeds: [baseEmbed('Teams', division ? `No teams found in ${division}.` : 'No teams found.')] });
    const embed = baseEmbed(division ? `${division} Teams` : 'All Teams');
    for (const div of division ? [division] : ['D1', 'D2', 'D3']) {
      const divTeams = teams.filter(t => t.division === div);
      embed.addFields({ name: div, value: divTeams.length ? divTeams.map(t => `**${t.name}** — ${countMembers(t.id)} members`).join('\n') : 'None', inline: false });
    }
    return interaction.reply({ embeds: [embed] });
  },
};
