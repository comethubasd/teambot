const { syncAllKnownAndUnrankedMembers } = require('../utils/memberRoleSync');

let started = false;

function startAutoRoleSyncJob(client) {
  if (started) return;
  started = true;

  async function run() {
    if (!client.isReady()) return;

    for (const guild of client.guilds.cache.values()) {
      try {
        await syncAllKnownAndUnrankedMembers(guild);
      } catch (error) {
        console.error(`Auto role sync failed for guild ${guild.id}:`, error.message);
      }
    }
  }

  setTimeout(run, 15 * 1000);
  setInterval(run, 10 * 60 * 1000);
}

module.exports = { startAutoRoleSyncJob };
