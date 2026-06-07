const { SlashCommandBuilder } = require('discord.js');
const { getUserTeam, updateTeamCaptain, clearTeamViceCaptain } = require('../database/teams');
const { getTeamMember } = require('../database/members');
const { errorEmbed, successEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { syncMemberRoles } = require('../utils/memberRoleSync');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('transfer-captain')
    .setDescription('Transfer your team captain ownership to a main member.')
    .addUserOption(o => o.setName('user').setDescription('New captain').setRequired(true)),

  async execute(interaction) {
    const target = interaction.options.getUser('user', true);
    const team = getUserTeam(interaction.guildId, interaction.user.id);
    if (!team) return interaction.reply({ embeds: [errorEmbed('You are not on a team.')], ephemeral: true });
    if (team.captain_id !== interaction.user.id) return interaction.reply({ embeds: [errorEmbed('Only the captain can transfer captain.')], ephemeral: true });
    if (target.id === interaction.user.id) return interaction.reply({ embeds: [errorEmbed('You are already the captain.')], ephemeral: true });
    const targetMember = getTeamMember(team.id, target.id);
    if (!targetMember) return interaction.reply({ embeds: [errorEmbed('That user is not on your team.')], ephemeral: true });
    if (targetMember.status !== 'main') return interaction.reply({ embeds: [errorEmbed('Recently joined members cannot become captain yet.')], ephemeral: true });

    const oldCaptain = interaction.user.id;
    updateTeamCaptain(team.id, target.id);
    if (team.vice_captain_id === target.id) clearTeamViceCaptain(team.id);

    await syncMemberRoles(interaction.guild, oldCaptain).catch(() => null);
    await syncMemberRoles(interaction.guild, target.id).catch(() => null);

    await logAction(interaction.client, interaction.guildId, 'Captain Transferred', `<@${oldCaptain}> transferred captain of **${team.name}** to <@${target.id}>.`);
    return interaction.reply({ embeds: [successEmbed('Captain Transferred', `<@${target.id}> is now captain of **${team.name}**.`)] });
  },
};
