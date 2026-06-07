const { getPendingPromotions, promoteMember } = require('../database/members');
const { logAction } = require('../utils/logger');
const { syncMemberRolesByGuildId } = require('../utils/memberRoleSync');

let started = false;

function startPromotePendingMembersJob(client) {
  if (started) return;
  started = true;

  async function run() {
    const pending = getPendingPromotions();
    for (const member of pending) {
      try {
        promoteMember(member.user_id);
        await syncMemberRolesByGuildId(client, member.guild_id, member.user_id).catch(() => null);
        await logAction(client, member.guild_id, 'Member Became Main', `<@${member.user_id}> is now a main member of **${member.team_name}**.`);
        const user = await client.users.fetch(member.user_id).catch(() => null);
        if (user) await user.send(`You are now a main member of **${member.team_name}**.`).catch(() => null);
      } catch (error) {
        console.error('Failed to promote member:', error);
      }
    }
  }

  run();
  setInterval(run, 5 * 60 * 1000);
}

module.exports = { startPromotePendingMembersJob };
