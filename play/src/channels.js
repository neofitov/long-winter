// The places the game is published on, and what differs between them: one codebase, one build tool
// (node tools/release.mjs --channel <name>), a setting per place (2026-12-23, Oleg's yes to the publishing plan in
// reports/Web game publishing channels.md). Plain data: read by the game (src/lib/channel.js) and by the build tool.
//   code:  its name in the play statistics (host); 'cg' and 'gh' are older than this file and stay as they were
//   stats: whether our own play statistics may be sent from there; false where the portal's rules forbid outside calls
//          (the build then has no collector address in it at all)
//   blood: whether a shot draws blood to begin with; the player can change it in the diary's Help
export const CHANNELS = {
  crazygames: { code: 'cg', stats: true, blood: true },
  site: { code: 'gh', stats: true, blood: true },
  itch: { code: 'itch', stats: true, blood: true },
  newgrounds: { code: 'ng', stats: true, blood: true },
  arkadium: { code: 'ark', stats: true, blood: false },
  armor: { code: 'armor', stats: true, blood: true },
  // (Poki: no "visible body fluids"; statistics to our own server: not asked yet, so off till they say)
  poki: { code: 'poki', stats: false, blood: false },
  youtube: { code: 'yt', stats: false, blood: false },
  playgama: { code: 'pg', stats: false, blood: false },
  gamepix: { code: 'gpix', stats: false, blood: false },
  gamedistribution: { code: 'gd', stats: false, blood: false },
};
