# OPENWORLD

by Shadab

An open-world crime adventure that runs in a browser tab. One HTML file, no downloads, nothing loaded from a server. Every texture, model, sound and radio station is made in code.

You are Teo Brack, back in Port Callory after six years on the boats. Your sister's garage is about to be taken by the man who owns the harbour. How you deal with that is the story. What you do the rest of the time is up to you.

![Downtown Port Callory](docs/downtown.jpg)

![The garage](docs/garage.jpg)

**To play:** download `index.html` and open it in Chrome or Edge.

## The map

A 12.8 km square with 82 square km of dry land: a waterfront city with towers, suburbs, docks and beach hotels, five small towns, farmland, forest, a snow mountain, red desert with mesas, a lake, a river and sand flats. Day and night, clear skies, cloud and rain.

## What you can do

- 9 story missions
- Walk, run, swim, jump, fight with fists, tyre iron, pistol, SMG and pump gun
- Take any car or motorbike. 10 cars and vans, 3 bikes, each drives differently
- 5 levels of police heat. They search where they last saw you
- 4 street races, taxi shifts, courier runs
- 6 homes with a garage, a gun shop, spray shop, diner, hospital
- 24 brass keys hidden around the state
- Full map with routes, radar, 3 radio stations, automatic saving

## Controls

| | Keyboard and mouse | Xbox controller |
|---|---|---|
| Move, steer | W A S D | Left stick |
| Look | Mouse | Right stick |
| Sprint / jump | Shift / Space | A / X |
| Take or leave a vehicle | F or E | Y |
| Punch, fire / aim | Left / right mouse | RT / LT |
| Gas, brake / handbrake | W, S / Space | RT, LT / RB |
| Weapon / radio / horn | Q / R / H | RB / D-pad left / left stick click |
| Map / pause | M / P | View / Menu |

Phones get on-screen buttons.

## Build

```
npm install
node build.mjs
```

Writes `index.html`. The source is in `src`, joined in file-name order. `tools/bot.js` can play the missions by itself. `tools/play.mjs` runs it in Chrome and takes lines of code to run in the game, for example:

```
node tools/play.mjs "(()=>{Story.start(MISSIONS[0]);BOT.run(300,()=>!Story.run);return Story.done})()"
```

Set `CHROME` if Chrome is not at `/usr/bin/google-chrome`.

Made with three.js. The world, characters, vehicles and brands are invented for this game.
