# Discord Team Management Bot

A full Discord team-management bot built with Node.js, discord.js v14, and SQLite.

## Features

- `/create-team`
- `/invite` with DM buttons
- `/accept`, `/decline`, `/invites`
- `/team roster`, `/team info`, `/team kick`, `/team disband`, `/team rename`
- `/teams` grouped by D1, D2, and D3
- `/leave-team`
- `/transfer-captain`
- `/cancel-invite`
- `/admin delete-team`, `/admin remove-member`, `/admin set-division`, `/admin force-main`, `/admin set-max-members`, `/admin set-log-channel`
- `/member-role`
- `/role create` and `/role panel`
- Role editor GUI with buttons and modals
- Pending-main system: new members become main after 3 days
- Admin logs
- SQLite database

## Requirements

- Node.js 18.17 or newer
- A Discord bot application
- Bot permissions:
  - Send Messages
  - Use Slash Commands
  - Embed Links
  - Manage Roles
  - Read Message History
  - View Channels

The bot must have a role higher than any team role it creates or edits.

## Discord Developer Portal Setup

1. Go to Discord Developer Portal.
2. Create an application.
3. Open the Bot tab.
4. Create a bot.
5. Copy the token into `.env`.
6. Turn on these privileged intents:
   - Server Members Intent
7. Invite the bot with these permissions:
   - View Channels
   - Send Messages
   - Embed Links
   - Manage Roles
   - Read Message History
   - Use Slash Commands

Recommended invite permission integer:

```text
268561472
```

You can also use the OAuth2 URL Generator in the Developer Portal.

## Install

```bash
npm install
cp .env.example .env
```

Fill in `.env`:

```env
DISCORD_TOKEN=your_bot_token_here
CLIENT_ID=your_application_client_id_here
GUILD_ID=your_test_server_id_here
DATABASE_PATH=./data/teams.db
```

## Deploy Slash Commands

For development, put your server ID in `GUILD_ID`, then run:

```bash
npm run deploy
```

Guild commands update almost instantly.

For global commands, leave `GUILD_ID` empty and run:

```bash
npm run deploy
```

Global commands may take a while to appear.

## Run

```bash
npm start
```

## Reset Database

```bash
npm run reset-db
```

Then run:

```bash
npm start
```

## First Server Setup

1. Move the bot role above the base member role and above any team roles.
2. Run:

```text
/member-role role:@YourBaseMemberRole
```

3. Optional: set log channel:

```text
/admin set-log-channel channel:#team-logs
```

4. Optional: set max team members:

```text
/admin set-max-members number:18
```

## Notes About Role Gradients and Role Icons

Discord role gradients use Enhanced Role Styles. They only work if the server has the `ENHANCED_ROLE_COLORS` guild feature.

Role icons only work if the server has the `ROLE_ICONS` guild feature.

The bot checks for these features before trying to use them. If Discord changes the API for enhanced role colors, the bot will fail safely and show a clean error.

## New role sync commands

This version adds automatic rank role syncing. You do not need to manually run sync commands during normal use.

### Set the division roles

Use these as an administrator:

```text
/rank-roles set-division division:D1 role:@D1
/rank-roles set-division division:D2 role:@D2
/rank-roles set-division division:D3 role:@D3
```

### Set unranked, captain, and vice captain roles

```text
/rank-roles set-unranked role:@Unranked
/rank-roles set-captain role:@Captain
/rank-roles set-vice-captain role:@Vice Captain
```

### Sync roles

After setting roles, run this once to fix everyone:

```text
/rank-roles sync-all
```

Backup/manual fix commands are still included in case Discord misses an update:

```text
/rank-roles sync-player user:@Player
/rank-roles sync-team team_name:Team Name
```

### Player search

```text
/player user:@Player
```

This shows the player’s team, division, captain, vice captain, and full roster.

### Multiple invites

The invite command now supports up to 10 users at once:

```text
/invite user1:@User user2:@User2 user3:@User3
```

### Vice captain

Captains can set or remove a vice captain:

```text
/team set-vice-captain user:@Player
/team remove-vice-captain
```

Only main members can become vice captain.

### Automatic behavior

The bot now tries to keep roles correct automatically:

- D1 teams get the D1 role.
- D2 teams get the D2 role.
- D3 teams get the D3 role.
- Users with no team get the unranked role.
- Captains get the captain role.
- Vice captains get the vice captain role.
- Leaving, getting kicked, or team disbanding removes team rank/captain/vice roles and gives unranked.
- Admin division changes automatically resync the whole team.
- Duplicate team names are blocked by command checks and database uniqueness.

The bot still needs **Manage Roles**, and its bot role must be above every role it needs to add/remove.
