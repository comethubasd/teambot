const { EmbedBuilder } = require('discord.js');
const { discordTimestamp, msUntil } = require('./time');

function baseEmbed(title, description = null) {
  const embed = new EmbedBuilder().setTitle(title).setTimestamp(new Date());
  if (description) embed.setDescription(description);
  return embed;
}

function errorEmbed(message) {
  return baseEmbed('Error', message);
}

function successEmbed(title, message) {
  return baseEmbed(title, message);
}

function rosterEmbed(team, members, role = null) {
  const main = members.filter(m => m.status === 'main');
  const pending = members.filter(m => m.status === 'pending_main');
  const embed = baseEmbed(`${team.name} Roster`)
    .addFields(
      { name: 'Division', value: team.division, inline: true },
      { name: 'Captain', value: `<@${team.captain_id}>`, inline: true },
      { name: 'Vice Captain', value: team.vice_captain_id ? `<@${team.vice_captain_id}>` : 'None', inline: true },
      { name: 'Members', value: `${members.length}`, inline: true },
    );
  if (role) embed.addFields({ name: 'Team Role', value: `<@&${role.id}>`, inline: true });
  embed.addFields(
    { name: 'Main Members', value: main.length ? main.map(m => `<@${m.user_id}>`).join('\n') : 'None', inline: false },
    { name: 'Recently Joined', value: pending.length ? pending.map(m => `<@${m.user_id}> — main ${discordTimestamp(m.main_at, 'R')} (${msUntil(m.main_at)})`).join('\n') : 'None', inline: false },
  );
  return embed;
}

function teamInfoEmbed(team, members, role = null) {
  return rosterEmbed(team, members, role)
    .setTitle(`${team.name} Info`)
    .addFields({ name: 'Created', value: discordTimestamp(team.created_at, 'F'), inline: true });
}

function inviteEmbed(invite, count, max) {
  return baseEmbed('Team Invite')
    .setDescription(`You were invited to join **${invite.team_name}**.`)
    .addFields(
      { name: 'Captain', value: `<@${invite.captain_id}>`, inline: true },
      { name: 'Division', value: invite.division, inline: true },
      { name: 'Members', value: `${count}/${max}`, inline: true },
      { name: 'Expires', value: discordTimestamp(invite.expires_at, 'R'), inline: true },
    );
}

function rolePanelEmbed(team, role, guild) {
  const supportsGradient = guild.features.includes('ENHANCED_ROLE_COLORS');
  const supportsIcons = guild.features.includes('ROLE_ICONS');
  return baseEmbed('Team Role Editor')
    .setDescription(`Editing role for **${team.name}**.`)
    .addFields(
      { name: 'Role', value: role ? `<@&${role.id}>` : 'No role found', inline: true },
      { name: 'Name', value: role?.name || 'Missing', inline: true },
      { name: 'Position', value: role ? `${role.position}` : 'Missing', inline: true },
      { name: 'Role Icons', value: supportsIcons ? 'Supported' : 'Not supported', inline: true },
      { name: 'Gradient/Holographic', value: supportsGradient ? 'Supported' : 'Not supported', inline: true },
    );
}

module.exports = { baseEmbed, errorEmbed, successEmbed, rosterEmbed, teamInfoEmbed, inviteEmbed, rolePanelEmbed };
