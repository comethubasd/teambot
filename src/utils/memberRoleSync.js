const { getSettings } = require('../database/settings');
const { getTeamById, getUserTeam } = require('../database/teams');
const { listMembers } = require('../database/members');

function configuredRoleIds(settings) {
  return [
    settings.d1_role_id,
    settings.d2_role_id,
    settings.d3_role_id,
    settings.unranked_role_id,
    settings.captain_role_id,
    settings.vice_captain_role_id,
  ].filter(Boolean);
}

function roleIdForDivision(settings, division) {
  if (division === 'D1') return settings.d1_role_id;
  if (division === 'D2') return settings.d2_role_id;
  return settings.d3_role_id;
}

async function fetchGuild(guildOrClient, guildId = null) {
  if (guildOrClient?.members && guildOrClient?.roles) return guildOrClient;
  if (!guildId) return null;
  return guildOrClient.guilds.fetch(guildId).catch(() => null);
}

async function tryRemoveRole(member, roleId) {
  if (!roleId || !member.roles.cache.has(roleId)) return { removed: false, failed: false };
  await member.roles.remove(roleId, 'Team rank role sync');
  return { removed: true, failed: false };
}

async function tryAddRole(member, roleId) {
  if (!roleId || member.roles.cache.has(roleId)) return { added: false, failed: false };
  await member.roles.add(roleId, 'Team rank role sync');
  return { added: true, failed: false };
}

async function syncMemberRoles(guild, userId) {
  const settings = getSettings(guild.id);
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member || member.user.bot) return { ok: false, added: 0, removed: 0, failed: 0, reason: 'Member not found or bot.' };

  const team = getUserTeam(guild.id, userId);
  const desired = new Set();

  if (team) {
    const divisionRoleId = roleIdForDivision(settings, team.division);
    if (divisionRoleId) desired.add(divisionRoleId);
    if (settings.captain_role_id && team.captain_id === userId) desired.add(settings.captain_role_id);
    if (settings.vice_captain_role_id && team.vice_captain_id === userId) desired.add(settings.vice_captain_role_id);
  } else if (settings.unranked_role_id) {
    desired.add(settings.unranked_role_id);
  }

  let added = 0;
  let removed = 0;
  let failed = 0;

  for (const roleId of configuredRoleIds(settings)) {
    try {
      if (!desired.has(roleId)) {
        const result = await tryRemoveRole(member, roleId);
        if (result.removed) removed += 1;
      }
    } catch (error) {
      console.error(`Failed removing synced role ${roleId} from ${userId}:`, error.message);
      failed += 1;
    }
  }

  for (const roleId of desired) {
    try {
      const result = await tryAddRole(member, roleId);
      if (result.added) added += 1;
    } catch (error) {
      console.error(`Failed adding synced role ${roleId} to ${userId}:`, error.message);
      failed += 1;
    }
  }

  return { ok: failed === 0, added, removed, failed, hasTeam: Boolean(team) };
}

async function syncMemberRolesByGuildId(client, guildId, userId) {
  const guild = await fetchGuild(client, guildId);
  if (!guild) return { ok: false, added: 0, removed: 0, failed: 1, reason: 'Guild not found.' };
  return syncMemberRoles(guild, userId);
}

async function syncTeamRoles(guild, teamId) {
  const members = listMembers(teamId);
  let added = 0;
  let removed = 0;
  let failed = 0;

  for (const memberRow of members) {
    const result = await syncMemberRoles(guild, memberRow.user_id);
    added += result.added || 0;
    removed += result.removed || 0;
    failed += result.failed || 0;
  }

  return { added, removed, failed, members: members.length };
}

async function syncTeamRoleToAllMembers(guild, teamId) {
  const team = getTeamById(teamId);
  if (!team || !team.role_id) return { added: 0, failed: 0, skipped: 0, reason: 'Team has no role.' };

  const members = listMembers(teamId);
  const role = await guild.roles.fetch(team.role_id).catch(() => null);
  if (!role) return { added: 0, failed: members.length, skipped: 0, reason: 'Team role was not found.' };

  let added = 0;
  let failed = 0;
  let skipped = 0;

  for (const memberRow of members) {
    try {
      const member = await guild.members.fetch(memberRow.user_id).catch(() => null);
      if (!member) {
        failed += 1;
        continue;
      }
      if (member.roles.cache.has(role.id)) {
        skipped += 1;
        continue;
      }
      await member.roles.add(role, `Added team role for ${team.name}`);
      added += 1;
    } catch (error) {
      console.error(`Failed to add team role to ${memberRow.user_id}:`, error.message);
      failed += 1;
    }
  }

  return { added, failed, skipped };
}

async function removeTeamRoleFromUser(guild, userId, teamId) {
  const team = getTeamById(teamId);
  if (!team || !team.role_id) return { ok: false, reason: 'Team has no role.' };
  const role = await guild.roles.fetch(team.role_id).catch(() => null);
  if (!role) return { ok: false, reason: 'Team role was not found.' };
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return { ok: false, reason: 'Member was not found.' };
  if (!member.roles.cache.has(role.id)) return { ok: true, reason: 'Member does not have role.' };
  await member.roles.remove(role, `Removed team role for ${team.name}`);
  return { ok: true };
}

async function addTeamRoleToUser(guild, userId, teamId) {
  const team = getTeamById(teamId);
  if (!team || !team.role_id) return { ok: false, reason: 'Team has no role.' };
  const role = await guild.roles.fetch(team.role_id).catch(() => null);
  if (!role) return { ok: false, reason: 'Team role was not found.' };
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) return { ok: false, reason: 'Member was not found.' };
  if (member.roles.cache.has(role.id)) return { ok: true, reason: 'Member already has role.' };
  await member.roles.add(role, `Added team role for ${team.name}`);
  return { ok: true };
}

async function syncAllKnownAndUnrankedMembers(guild) {
  await guild.members.fetch();
  let synced = 0;
  let failed = 0;

  for (const [, member] of guild.members.cache) {
    if (member.user.bot) continue;
    const result = await syncMemberRoles(guild, member.id);
    if (result.failed) failed += 1;
    else synced += 1;
  }

  return { synced, failed };
}

module.exports = {
  syncMemberRoles,
  syncMemberRolesByGuildId,
  syncTeamRoles,
  syncTeamRoleToAllMembers,
  syncAllKnownAndUnrankedMembers,
  addTeamRoleToUser,
  removeTeamRoleFromUser,
  addTeamRoleToAllMembers: syncTeamRoleToAllMembers,
};
