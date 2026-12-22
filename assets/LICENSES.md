# Asset licences

| What | Where from | Licence | Files |
|---|---|---|---|
| Sounds | Kenney, Impact Sounds (www.kenney.nl) | CC0 1.0 | sfx/snow1-5 (footstep_snow_000-004), wood1-5 (footstep_wood_000-004), heavy1-3 (impactWood_heavy_000-002), drop1-3 (impactWood_medium_000, 002, 004), knock1-3 (impactWood_light_000, 002, 004), plank1-2 (impactPlank_medium_001, 002), soft1-2 (impactSoft_medium_000, 002); converted to mono mp3 |
| Sounds | Kenney, RPG Audio | CC0 1.0 | sfx/chop1 (chop), cloth1-2 (cloth1, cloth2); converted to mono mp3. No creak or door sounds, no metal pot, no scrape loops (Oleg). |
| Sounds | Our own (made in code) | Ours | sfx/rifle-shot: the rifle shot, `src/view/sound.js` rifleBuffer rendered to mp3 by `tools/rifle-sound.mjs` (2026-12-22: built in the page it froze the game) |
| The household | Meshy (meshy.ai), made on Oleg's paid Pro plan (private licence, commercial use allowed) | Meshy Pro terms | people/luka.glb, ana.glb, pip.glb: the models, rigs and motions (library motions and Text to Motion clips), painted by the game |
| The wolf and the deer | Meshy, Oleg's Pro plan, as above | Meshy Pro terms | animals/wolf.glb, deer.glb: models, rigs and library motions (the wolf's growl is a cut of its howl motion) |
| The wolf's voice | ElevenLabs Sound Effects (elevenlabs.io), **made 2026-12-22 on Oleg's paid Starter plan** with the prompts of his 2026-12-07 picks; the takes closest to those picks by sound (length, loudness over time, brightness, pitch): "A single huge grey wolf howling…" #3, "A huge wolf crouched low… growling" #3, "A big wild wolf… warning snarl" #2, "Low-pitched pained cry of a huge grey wolf…" #4 | Paid plan: commercial use allowed, kept after the subscription ends (ElevenLabs help: content generated during a paid subscription). The free-plan takes of 2026-12-07 are no longer in the game. | sfx/wolf-howl, wolf-growl, wolf-warn, wolf-yelp (MP3 44.1 kHz as downloaded) |
| The deer's death | ElevenLabs Sound Effects, **made 2026-12-22 on Oleg's paid Starter plan** with the prompt of his pick of that morning: "A wounded red deer gives one short, hoarse, bleating cry of pain, then collapses and falls heavily onto deep soft snow…" #4, the closest to that pick | Paid plan, as above. The free-plan take is no longer in the game. | sfx/deer-cry (MP3 44.1 kHz as downloaded; its thud at 2.7 s times the deer's fall) |

Made in code: the lodge and the valley (src/view/lodge.js), the snow, the wind, the fire's crackle and roar, the whoosh and the dawn
birds (src/view/sound.js); the overlay's pictures (src/view/icons.js). The one library, three.js, is MIT (vendor/three).
