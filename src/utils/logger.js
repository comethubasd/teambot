const { EmbedBuilder } = require('discord.js');
const { getSettings } = require('../database/settings');

async function logAction(client, guildId, title, description) {
  try {
    const settings = getSettings(guildId);
    if (!settings.log_channel_id) return;
    const guild = await client.guilds.fetch(guildId).catch(() => null);
    if (!guild) return;
    const channel = await guild.channels.fetch(settings.log_channel_id).catch(() => null);
    if (!channel || !channel.isTextBased()) return;
    const embed = new EmbedBuilder().setTitle(title).setDescription(description).setTimestamp(new Date());
    await channel.send({ embeds: [embed] });
  } catch (error) {
    console.error('Failed to send log:', error);
  }
}

module.exports = { logAction };
