# MAHANAGAR — Chaar Bhai ko Samrajya

An open-world crime game in the browser. Four friends from Galli No. 7, Krish, Aalok, Kushal and Niraj, start as a small local gang. They build a criminal empire across Greater Mahanagar, a fictional Nepal-inspired valley city, and end by taking the whole city from its President.

- **100 main missions in 10 chapters**, plus **25 side quests**
- **About 40% split missions:** each of the four characters does a different job in a different place at the same time. **The rest are crew missions:** heists, robberies, chases, battles and escapes.
- **Online for 1 to 4 players.** Any character that no player picks is played by an AI teammate. The AI travels on foot or by car and really does its own job.
- **A 15.6 km × 15.6 km map:**
  - the old city
  - Naya Mahanagar business district (CBD) and its towers
  - northern suburbs and an industrial area
  - the airport and an army base
  - Kalo Pani Jail
  - Tal Nagar lake and harbour
  - farms, villages, a quarry and a forest
  - mountains all around
- **GTA-style action:**
  - **Weapons:** fists, lathi, pistol, SMG, shotgun, assault rifle and sniper rifle
  - **Combat:** aiming, cover-free gunfights, health and armour, and teammates who revive you
  - **Police:** wanted stars ★–★★★★★, with police cars and armed police that chase you
  - **Vehicles:** enemy cars that chase you and shoot from the windows. Vehicles can be destroyed and explode.
- Realistic 3D people (the four leads and 8 kinds of townspeople), Mixamo motion-captured animations, realistic cars and guns.
- Keyboard and mouse, game controller and touch screen all work at the same time. Graphics presets range from Low (old laptops and phones) to Ultra.

Violence is non-graphic: there is no blood, and people who are taken out fall down. The city, its people, its gangs and its President are all made up.

---

## Chito suru garne (Quick start)

1. Extract the ZIP.
2. Double-click **`index.html`** (or **`PLAY_MAHANAGAR.bat`** on Windows). The game opens in Chrome, Edge or Firefox. Nothing needs to be installed.
3. Click **New Game**, then pick a character.

To play **online with friends**, use the hosted version (Render), or run the server yourself (see "Online multiplayer" below).

## Controls

| Action | Keyboard + mouse | Controller | Touch |
|---|---|---|---|
| Move | W A S D | Left stick | Left joystick |
| Look / aim | Mouse | Right stick | Drag right side |
| Shoot / punch | Left click | RT | FIRE |
| Aim (zoom) | Right click (hold) | LT (hold) | AIM (toggle) |
| Reload | R | D-pad left | RELOAD |
| Next / previous weapon | Q / Z, keys 1–7 | RB / LB | WEAPON |
| Run | Shift | L3 | RUN |
| Jump / crouch | Space / Ctrl | A / B | JUMP / CROUCH |
| Use / talk | E | X | USE |
| Get in / out of a vehicle | F | Y | USE / EXIT |
| Drive: gas / brake / handbrake | W / S / Space | RT / LT / LB-RB | Joystick, BRAKE |
| Krish's slap (only Krish) | G | D-pad down | — |
| Map / phone / pause | M / Tab / Esc | Back / D-pad up / Start | MENU |

All keys can be changed in **Settings → Controls**.

## How to play

- **Missions:** go to the yellow diamond on the map and press **E** to start. Blue diamonds are side quests.
- **Split missions:** the HUD shows your own job first and how the others are doing below it. If someone finishes early, they can go and help the others.
- **When you are down:** a teammate who stands next to you revives you. Otherwise you wake up at the hospital and the mission restarts from its checkpoint.
- **Police:** shooting near people, hurting civilians or attacking police gives you wanted stars. Get out of police sight and stay out until the stars stop flashing. At one star the police can arrest you.
- **Guns and armour:** buy them at **Thapa Arms** (the gun shop). Missions also give you new weapons. Enemies drop ammo and cash.
- **Turf:** some missions take an area for Chaar Bhai. The number is shown in the top-left.
- **Escapes:** lose the police, or get far enough out of the area (the HUD says how far).
- **Stuck on a mission?** After failing the same mission 3 times, **Pause → Skip mission** appears (you get half the pay).

## Saves

There are **5 save slots**. **New Game** asks which slot to use, so starting a new story never deletes another one. **Load Game** lists every save with its chapter, mission and money; the bin icon deletes a save. Each slot has its own money, weapons and levels. The game saves after every mission, and **Pause → Save game** saves your spot on the map. **Story Mode → Export / Import** moves saves between computers.

## Language and voices

**Settings → Gameplay → Language:** English or Nepali (romanized). All story dialogue, radio calls and fight shouts change.

**Real voices (optional, once):** double-click **MAKE_VOICES.bat** in the game folder (needs Python from python.org and internet; about 5–10 minutes). It creates the `voices` folder with about 800 natural voice lines (Microsoft neural voices: Nepali and Indian English, a different sound for every character). The game uses them automatically; without them it uses your browser's built-in voice. To get them online too, push the `voices` folder to GitHub with the game.

## Online multiplayer

The game server (folder `source/server`) serves the game and relays online play over WebSocket. This works across different home Wi-Fi and mobile networks.

```
cd source/server
npm install
node server.js        # open http://localhost:9000
```

On Render, `render.yaml` is ready: use a Blueprint from this repository, and the game is served at your Render URL.

One player clicks **Multiplayer → Host (private)** and shares the 5-letter room code. Friends click **Join** and type the code. Up to 4 players can join, and empty characters are AI.

## Project layout

- `index.html` — the whole game in one file (built)
- `source/src` — game code (three.js)
- `source/assets` — models and animations
- `source/server` — game + multiplayer server
- `source/tests` — automated tests (bot plays every mission, multiplayer tests)
- `source/tools` — build and asset tools (`node tools/build.mjs`)

## Credits and licences

- three.js (MIT). Characters: humanforge / MakeHuman assets (CC0). Soldier model: three.js examples (MIT).
- Cars and guns: Quaternius (CC0), via the shooter-asset-library on GitHub.
- Animations: Mixamo (Adobe; free for use in games).
- HDRI skies and textures: Poly Haven via @pmndrs/assets (CC0).
- Everything else (code, story, city, audio) was made for this project.
