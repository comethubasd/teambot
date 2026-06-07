const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { getTeamByCaptain, getUserTeam } = require('../database/teams');
const { createInvite } = require('../database/invites');
const { countMembers } = require('../database/members');
const { getSettings } = require('../database/settings');
const { errorEmbed, successEmbed, inviteEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');

const builder = new SlashCommandBuilder()
  .setName('invite')
  .setDescription('Invite one or multiple users to your team.')
  .addUserOption(o => o.setName('user1').setDescription('User to invite').setRequired(true));

for (let i = 2; i <= 10; i += 1) {
  builder.addUserOption(o => o.setName(`user${i}`).setDescription(`Optional user ${i}`).setRequired(false));
}

module.exports = {
  data: builder,

  async execute(interaction) {
    const team = getTeamByCaptain(interaction.guildId, interaction.user.id);
    if (!team) return interaction.reply({ embeds: [errorEmbed('Only a team captain can invite users.')], ephemeral: true });

    const settings = getSettings(interaction.guildId);
    const targets = [];
    const seen = new Set();

    for (let i = 1; i <= 10; i += 1) {
      const user = interaction.options.getUser(`user${i}`);
      if (!user || seen.has(user.id)) continue;
      seen.add(user.id);
      targets.push(user);
    }

    if (!targets.length) return interaction.reply({ embeds: [errorEmbed('No users were selected.')], ephemeral: true });

    let currentCount = countMembers(team.id);
    const results = [];

    for (const target of targets) {
      if (target.bot) {
        results.push(`❌ <@${target.id}> is a bot.`);
        continue;
      }

      if (getUserTeam(interaction.guildId, target.id)) {
        results.push(`❌ <@${target.id}> is already on a team.`);
        continue;
      }

      if (currentCount >= settings.max_team_members) {
        results.push(`❌ <@${target.id}> was not invited because your team is full.`);
        continue;
      }

      const invite = createInvite(team.id, target.id, interaction.user.id);
      const fullInvite = {
        ...invite,
        guild_id: interaction.guildId,
        team_name: team.name,
        division: team.division,
        captain_id: team.captain_id,
      };

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`invite_accept:${invite.id}`).setLabel('Accept Invite').setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`invite_decline:${invite.id}`).setLabel('Decline Invite').setStyle(ButtonStyle.Danger),
      );

      let dmOk = true;
      try {
        await target.send({ embeds: [inviteEmbed(fullInvite, currentCount, settings.max_team_members)], components: [row] });
      } catch {
        dmOk = false;
      }

      currentCount += 1; // reserve a spot for this sent invite in this command only
      results.push(dmOk
        ? `✅ Invited <@${target.id}>.`
        : `⚠️ Invite saved for <@${target.id}>, but I could not DM them. They can use \`/accept team_name:${team.name}\`.`);

      await logAction(interaction.client, interaction.guildId, 'Member Invited', `<@${target.id}> was invited to **${team.name}** by <@${interaction.user.id}>.`);
    }

    return interaction.reply({ embeds: [successEmbed('Invites Processed', results.join('\n'))], ephemeral: true });
  },
};
