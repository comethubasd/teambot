const { Events, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder } = require('discord.js');
const { listTeams, getTeamByCaptain, getTeamById, deleteTeam, getUserTeam } = require('../database/teams');
const { listMembers, removeMember } = require('../database/members');
const { acceptInviteById, declineInviteById } = require('../utils/teamUtils');
const { errorEmbed, successEmbed, rolePanelEmbed } = require('../utils/embeds');
const { logAction } = require('../utils/logger');
const { canBotManageRole, parseHexColor, editRoleGradient } = require('../utils/roleUtils');
const { rolePanelRows } = require('../commands/role');
const { discordTimestamp } = require('../utils/time');
const { syncMemberRoles, syncTeamRoleToAllMembers, removeTeamRoleFromUser } = require('../utils/memberRoleSync');

async function safeUpdate(interaction, payload) {
  if (interaction.replied || interaction.deferred) return interaction.followUp(payload).catch(() => null);
  return interaction.reply(payload).catch(() => null);
}

async function deleteTeamAndRole(interaction, team, logTitle) {
  const members = listMembers(team.id);

  if (team.role_id) {
    const role = await interaction.guild.roles.fetch(team.role_id).catch(() => null);
    if (role && canBotManageRole(interaction.guild, role)) {
      await role.delete(`${logTitle}: ${team.name}`).catch(() => null);
    }
  }

  deleteTeam(team.id);

  for (const memberRow of members) {
    await syncMemberRoles(interaction.guild, memberRow.user_id).catch(() => null);
  }

  await logAction(interaction.client, interaction.guildId, logTitle, `**${team.name}** was deleted by <@${interaction.user.id}>.`);
}

module.exports = {
  name: Events.InteractionCreate,
  async execute(interaction) {
    try {
      if (interaction.isAutocomplete()) {
        const focused = interaction.options.getFocused();
        const teams = listTeams(interaction.guildId)
          .filter(t => t.name.toLowerCase().includes(String(focused).toLowerCase()))
          .slice(0, 25);
        return interaction.respond(teams.map(t => ({ name: t.name, value: t.name }))).catch(() => null);
      }

      if (interaction.isChatInputCommand()) {
        const command = interaction.client.commands.get(interaction.commandName);
        if (!command) return;
        return command.execute(interaction);
      }

      if (interaction.isButton()) {
        const [kind, value] = interaction.customId.split(':');

        if (interaction.customId === 'cancel_action') {
          return interaction.update({ embeds: [successEmbed('Cancelled', 'No changes were made.')], components: [] });
        }

        if (kind === 'invite_accept') {
          const result = await acceptInviteById(interaction, Number(value));
          if (!result.ok) return safeUpdate(interaction, { embeds: [errorEmbed(result.message)], components: [], ephemeral: true });
          return safeUpdate(interaction, { embeds: [successEmbed('Invite Accepted', `You joined **${result.invite.team_name}** as recently joined. You become main ${discordTimestamp(result.member.main_at, 'R')}.`)], components: [], ephemeral: true });
        }

        if (kind === 'invite_decline') {
          const result = await declineInviteById(interaction, Number(value));
          if (!result.ok) return safeUpdate(interaction, { embeds: [errorEmbed(result.message)], components: [], ephemeral: true });
          return safeUpdate(interaction, { embeds: [successEmbed('Invite Declined', `You declined the invite to **${result.invite.team_name}**.`)], components: [], ephemeral: true });
        }

        if (kind === 'team_disband_confirm' || kind === 'admin_delete_team_confirm') {
          const team = getTeamById(Number(value));
          if (!team) return interaction.update({ embeds: [errorEmbed('Team not found.')], components: [] });
          if (kind === 'team_disband_confirm' && team.captain_id !== interaction.user.id && !interaction.member.permissions.has('Administrator')) {
            return interaction.update({ embeds: [errorEmbed('Only the captain or an admin can confirm this.')], components: [] });
          }
          await deleteTeamAndRole(interaction, team, kind === 'team_disband_confirm' ? 'Team Disbanded' : 'Team Deleted');
          return interaction.update({ embeds: [successEmbed('Team Deleted', `**${team.name}** was deleted.`)], components: [] });
        }

        if (kind === 'admin_remove_captain_confirm') {
          const targetId = value;
          const team = getUserTeam(interaction.guildId, targetId);
          if (!team) return interaction.update({ embeds: [errorEmbed('That user is no longer on a team.')], components: [] });
          await removeTeamRoleFromUser(interaction.guild, targetId, team.id).catch(() => null);
          removeMember(targetId);
          await syncMemberRoles(interaction.guild, targetId).catch(() => null);
          await logAction(interaction.client, interaction.guildId, 'Captain Removed', `<@${targetId}> was removed from **${team.name}** by <@${interaction.user.id}>.`);
          return interaction.update({ embeds: [successEmbed('Captain Removed', `<@${targetId}> was removed from **${team.name}**.`)], components: [] });
        }

        if (interaction.customId.startsWith('role_')) {
          const team = getTeamByCaptain(interaction.guildId, interaction.user.id);
          if (!team || !team.role_id) return interaction.reply({ embeds: [errorEmbed('Only your team captain can edit this role.')], ephemeral: true });
          const role = await interaction.guild.roles.fetch(team.role_id).catch(() => null);
          if (!role) return interaction.reply({ embeds: [errorEmbed('Your team role is missing.')], ephemeral: true });
          if (!canBotManageRole(interaction.guild, role)) return interaction.reply({ embeds: [errorEmbed('My highest role must be above your team role.')], ephemeral: true });

          if (interaction.customId === 'role_close') return interaction.update({ embeds: [successEmbed('Closed', 'Role editor closed.')], components: [] });
          if (interaction.customId === 'role_preview') return interaction.update({ embeds: [rolePanelEmbed(team, role, interaction.guild)], components: rolePanelRows(interaction.guild) });

          if (interaction.customId === 'role_give_to_team') {
            const result = await syncTeamRoleToAllMembers(interaction.guild, team.id);
            await logAction(interaction.client, interaction.guildId, 'Team Role Synced', `<@${interaction.user.id}> gave <@&${role.id}> to all current members of **${team.name}**. Added: ${result.added}. Skipped: ${result.skipped}. Failed: ${result.failed}.`);
            return interaction.update({
              embeds: [successEmbed('Team Role Given', `Gave <@&${role.id}> to **${result.added}** member(s). Skipped: **${result.skipped}**. Failed: **${result.failed}**.`)],
              components: rolePanelRows(interaction.guild),
            });
          }

          const modal = new ModalBuilder();
          if (interaction.customId === 'role_edit_name') {
            modal.setCustomId('modal_role_name').setTitle('Edit Role Name').addComponents(
              new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel('New role name').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100).setValue(role.name)),
            );
            return interaction.showModal(modal);
          }
          if (interaction.customId === 'role_edit_color') {
            modal.setCustomId('modal_role_color').setTitle('Edit Solid Color').addComponents(
              new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('hex').setLabel('Hex color, example #ff8800').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(7)),
            );
            return interaction.showModal(modal);
          }
          if (interaction.customId === 'role_edit_gradient') {
            if (!interaction.guild.features.includes('ENHANCED_ROLE_COLORS')) return interaction.reply({ embeds: [errorEmbed('This server does not support enhanced role colors.')], ephemeral: true });
            modal.setCustomId('modal_role_gradient').setTitle('Edit Gradient').addComponents(
              new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('primary').setLabel('Primary hex color').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(7)),
              new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('secondary').setLabel('Secondary hex color').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(7)),
            );
            return interaction.showModal(modal);
          }
          if (interaction.customId === 'role_edit_icon') {
            if (!interaction.guild.features.includes('ROLE_ICONS')) return interaction.reply({ embeds: [errorEmbed('This server does not support role icons.')], ephemeral: true });
            modal.setCustomId('modal_role_icon').setTitle('Edit Role Icon').addComponents(
              new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('url').setLabel('Icon image URL').setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(500)),
            );
            return interaction.showModal(modal);
          }
        }
      }

      if (interaction.isModalSubmit()) {
        const team = getTeamByCaptain(interaction.guildId, interaction.user.id);
        if (!team || !team.role_id) return interaction.reply({ embeds: [errorEmbed('Only your team captain can edit this role.')], ephemeral: true });
        const role = await interaction.guild.roles.fetch(team.role_id).catch(() => null);
        if (!role) return interaction.reply({ embeds: [errorEmbed('Your team role is missing.')], ephemeral: true });
        if (!canBotManageRole(interaction.guild, role)) return interaction.reply({ embeds: [errorEmbed('My highest role must be above your team role.')], ephemeral: true });

        if (interaction.customId === 'modal_role_name') {
          const name = interaction.fields.getTextInputValue('name').trim();
          await role.edit({ name }, 'Team role name edit');
          await logAction(interaction.client, interaction.guildId, 'Team Role Edited', `<@${interaction.user.id}> renamed role for **${team.name}**.`);
          return interaction.reply({ embeds: [successEmbed('Role Updated', `Role name changed to **${name}**.`)], ephemeral: true });
        }
        if (interaction.customId === 'modal_role_color') {
          try {
            const color = parseHexColor(interaction.fields.getTextInputValue('hex'));
            await role.edit({ color }, 'Team role color edit');
            await logAction(interaction.client, interaction.guildId, 'Team Role Edited', `<@${interaction.user.id}> changed solid color for **${team.name}**.`);
            return interaction.reply({ embeds: [successEmbed('Role Updated', 'Solid role color updated.')], ephemeral: true });
          } catch (error) {
            return interaction.reply({ embeds: [errorEmbed(error.message)], ephemeral: true });
          }
        }
        if (interaction.customId === 'modal_role_gradient') {
          if (!interaction.guild.features.includes('ENHANCED_ROLE_COLORS')) return interaction.reply({ embeds: [errorEmbed('This server does not support enhanced role colors.')], ephemeral: true });
          try {
            await editRoleGradient(interaction.client, interaction.guildId, role.id, interaction.fields.getTextInputValue('primary'), interaction.fields.getTextInputValue('secondary'));
            await logAction(interaction.client, interaction.guildId, 'Team Role Edited', `<@${interaction.user.id}> changed gradient colors for **${team.name}**.`);
            return interaction.reply({ embeds: [successEmbed('Role Updated', 'Gradient role colors updated if supported by Discord API.')], ephemeral: true });
          } catch (error) {
            console.error(error);
            return interaction.reply({ embeds: [errorEmbed('Discord rejected the gradient update. The server may not support this API yet, or the bot role may be too low.')], ephemeral: true });
          }
        }
        if (interaction.customId === 'modal_role_icon') {
          if (!interaction.guild.features.includes('ROLE_ICONS')) return interaction.reply({ embeds: [errorEmbed('This server does not support role icons.')], ephemeral: true });
          const icon = interaction.fields.getTextInputValue('url').trim();
          try {
            await role.edit({ icon }, 'Team role icon edit');
            await logAction(interaction.client, interaction.guildId, 'Team Role Edited', `<@${interaction.user.id}> changed role icon for **${team.name}**.`);
            return interaction.reply({ embeds: [successEmbed('Role Updated', 'Role icon updated.')], ephemeral: true });
          } catch (error) {
            console.error(error);
            return interaction.reply({ embeds: [errorEmbed('Could not update the role icon. Use a direct PNG/JPG/WebP URL and make sure the server supports role icons.')], ephemeral: true });
          }
        }
      }
    } catch (error) {
      console.error(error);
      if (interaction.isRepliable()) {
        return safeUpdate(interaction, { embeds: [errorEmbed('Something went wrong while handling that interaction.')], ephemeral: true });
      }
    }
  },
};
