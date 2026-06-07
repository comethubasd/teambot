const { SlashCommandBuilder } = require('discord.js');
const { setMemberRole } = require('../database/settings');
const { requireAdmin } = require('../utils/permissions');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('member-role')
    .setDescription('Set the base member role team roles should sit above.')
    .addRoleOption(o => o.setName('role').setDescription('Base member role').setRequired(true)),
  async execute(interaction) {
    if (!requireAdmin(interaction)) return interaction.reply({ embeds: [errorEmbed('Administrator permission is required.')], ephemeral: true });
    const role = interaction.options.getRole('role', true);
    setMemberRole(interaction.guildId, role.id);
    await logAction(interaction.client, interaction.guildId, 'Member Role Set', `<@${interaction.user.id}> set base member role to <@&${role.id}>.`);
    return interaction.reply({ embeds: [successEmbed('Member Role Set', `Team roles will be placed above <@&${role.id}> when possible.`)], ephemeral: true });
  },
};
