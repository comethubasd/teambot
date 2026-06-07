const { Events } = require('discord.js');
const { syncMemberRoles } = require('../utils/memberRoleSync');

module.exports = {
  name: Events.GuildMemberAdd,
  async execute(member) {
    await syncMemberRoles(member.guild, member.id).catch(() => null);
  },
};
