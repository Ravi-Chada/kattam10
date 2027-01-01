# kattam10
A complex rule based checkered game involves war like strategy played by multiple players. 
<img width="820" height="788" alt="image" src="https://github.com/user-attachments/assets/318bcf72-2bc3-4640-8ca6-e30ae5a96e73" />

current rules and implementation of the game works as follows.

### Teams and turns

- Two teams, Red and Green, each have **10 shared pieces** and **1–3 players**. Seats can be human or computer-controlled.
- Players alternate between teams. Each player takes their own turn, but moves their team’s shared pieces.
- Each turn begins with one roll. Players must use all their roll values; if they cannot, the turn is forfeited and its moves are undone. A cape earned during the turn is retained.

### Dice and entry

- Two sticks each show **0–3**. Add their values; two zeros count as **12**.
- Rolling **1, 5, 6, or 12** earns another roll. Each capture also earns another roll.
- A player must roll a **1** to earn their cape before they can move.
- Once they have a cape, a **1 or 5** can bring a piece onto the board.
- Every teammate must launch at least one previously unlaunched piece. The game reserves pieces as necessary to make this possible.

### Outer track and captures

- Pieces move forward by the value of the roll. ✕ squares are safe.
- Outside safe squares, two or more opposing pieces block a landing.
- Until a team has launched all 10 pieces, it can share a square with an opponent but cannot capture them.
- Once all 10 have launched, landing on a lone opponent on an unsafe square sends that piece back to start. A previously launched piece remains marked as launched when sent back.
- A player’s first capture earns that player a **bow**. Without one, their pieces continue looping rather than entering the inner path.

### Inner path

- A player with a bow can move eligible pieces into the inner path. Pieces collect and form groups in this order: **4, 2, 2, 1, 1**.
- A group moves **roll ÷ group size** squares, so the roll must be divisible by the group’s size.
- On the contested stem, equal-sized groups capture by landing exactly on one another. A larger group captures a smaller one by landing on or passing it.
- A smaller group cannot pass a larger opposing group, but it can share its square. If the larger group then moves away, the smaller group is captured.
- Captured group pieces return to start. The U-shaped part of the inner path is safe.

### Winning

A group needs an **exact roll** to finish. The first team to get all 10 pieces home wins.

## Running the game

Install Node.js and run `npm start`, then open `http://localhost:3000`. To play online, host the Node server as a single web service and share the invite link.

## Project structure

- `shared/rules/standard.js` contains a few extracted rule values. The rest of the rules and board geometry remain in `shared/rules/engine.js`; changing the values alone is not yet a general rules-variant system.
- `shared/events.js` names the actions currently connected to media.
- `public/index.html`, `public/styles.css`, and `public/board.js` contain the interface and client game flow.
- `public/media-map.js` maps dice rolls, moves, and captures to sounds; `public/media.js` plays them and handles mute.
- `server/rooms.js` handles the existing in-memory room synchronization; `server.js` serves the game and assets.

To use a sound file, place an MP3, WAV, or OGG under `public/media/` and change the corresponding media-map entry to, for example, `() => ({src: 'media/sounds/move.mp3'})`. The current events are played on the device taking the action; they are not yet broadcast as separate media events to other players. Video and animation playback are not yet implemented.

Game state and rolls are still controlled by clients. Room links are not access control, and games disappear on server restart. Server-side action validation, seat ownership, and durable storage are future work.
