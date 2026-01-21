const { Client, GatewayIntentBits, PermissionsBitField } = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
});

// IDs des rôles
const ROLE_BAN_ID = "1463328494724321351";
const ROLE_KICK_ID = "1463375452088439031";

const DM_MESSAGE =
`Bonjour,

Après examen via le processus d’accueil, ton profil ne correspond pas aux règles ou à l’objectif du serveur.
L’accès est donc refusé.

Bonne continuation.`;

// Anti-spam: empêche plusieurs actions/MP pour le même membre en quelques secondes
const cooldown = new Map(); // key -> timestamp
const COOLDOWN_MS = 15_000; // 15s (tu peux baisser à 5s si tu veux)

function isInCooldown(key) {
  const now = Date.now();
  const last = cooldown.get(key);
  if (last && now - last < COOLDOWN_MS) return true;
  cooldown.set(key, now);

  // nettoyage léger
  setTimeout(() => {
    const t = cooldown.get(key);
    if (t && Date.now() - t >= COOLDOWN_MS) cooldown.delete(key);
  }, COOLDOWN_MS + 1000);

  return false;
}

client.on("guildMemberUpdate", async (oldMember, newMember) => {
  const key = `${newMember.guild.id}:${newMember.id}`;

  const hadBanRole = oldMember.roles.cache.has(ROLE_BAN_ID);
  const hasBanRole = newMember.roles.cache.has(ROLE_BAN_ID);

  const hadKickRole = oldMember.roles.cache.has(ROLE_KICK_ID);
  const hasKickRole = newMember.roles.cache.has(ROLE_KICK_ID);

  // rien à faire
  if ((hadBanRole === hasBanRole) && (hadKickRole === hasKickRole)) return;

  // 🔨 BAN (prioritaire)
  if (!hadBanRole && hasBanRole) {
    if (isInCooldown(key)) return;

    try {
      const me = newMember.guild.members.me;
      if (!me.permissions.has(PermissionsBitField.Flags.BanMembers)) return;

      try { await newMember.send(DM_MESSAGE); } catch {}

      await newMember.ban({ reason: "Accès refusé (rôle ban)" });
      console.log(`🔨 ${newMember.user.tag} banni.`);
    } catch (err) {
      console.error("❌ Erreur ban :", err);
    }
    return; // IMPORTANT: évite double traitement
  }

  // 🚪 KICK
  if (!hadKickRole && hasKickRole) {
    if (isInCooldown(key)) return;

    try {
      const me = newMember.guild.members.me;
      if (!me.permissions.has(PermissionsBitField.Flags.KickMembers)) return;

      try { await newMember.send(DM_MESSAGE); } catch {}

      await newMember.kick("Accès refusé (rôle kick)");
      console.log(`🚪 ${newMember.user.tag} exclu.`);
    } catch (err) {
      console.error("❌ Erreur kick :", err);
    }
  }
});

client.login(process.env.TOKEN);
