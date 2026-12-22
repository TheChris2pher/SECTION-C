MAHANAGAR original soundtrack (v2: gangster hip-hop + Nepali, real instruments)
=============================================================================
Story vibe: four friends from Galli No. 7 grow a small gang into a crime empire.

All melodies, beats and arrangements were composed for MAHANAGAR (tools/music/compose2.py).
The instruments are sampled from the GeneralUser GS SoundFont by S. Christian Collins, whose
licence allows its use in any music, private or commercial. No songs, loops or recordings
by anyone else were used, so there is no third-party copyright in these tracks.

theme        main menu: "Galli No. 7" (sitar riff, flute hook, shehnai, 808, boom-bap drums, madal)
roam_day     free roam, day: "Sadak" (nylon guitar, flute, sitar, Rhodes, boom-bap)
roam_night   free roam, night: "Raat ko Sahar" (Rhodes, sitar, shakuhachi, 808, lo-fi)
mission      mission tension: "Plan Bana" (pizzicato, piano, fiddle, half-time trap) - loops
action       combat / police chase: "Gang War" (brass, shehnai, taiko, drill 808) - loops
win, fail    mission passed / failed
radio_lok    car radio: Lok Dohori FM 98.2 (harmonium, flute, sarangi, madal, mandolin)
radio_lofi   car radio: Chill Kathmandu 91.6 (lo-fi)
radio_edm    car radio: Mahanagar Beats 104.4 (club track with a sitar drop)

Remake them: put GeneralUser-GS.sf2 in a folder, run `npm i spessasynth_core` there,
then SFBANK=<that folder> python3 tools/music/compose2.py [track names]
(the older fully-synthesized version is tools/music/compose.py)
