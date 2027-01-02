# kattam10

A strategy race game for two teams, with 10 shared pieces per team and 1–5 players per team. Play locally on one device or host an online room for friends and computer-controlled seats.

## Quick summary

**Board orientation:** Red starts at the top-left and moves toward the left spiral; Green starts at the top-right and moves toward the right spiral. Each team finishes in the colored home area at the bottom.

- **Roll:** Two stick dice show 0–3 each; add the values, or use 12 when both show zero.
- **Launch:** Roll 1 to earn the **🦸 Cape**. With a cape, 1 or 5 brings a piece onto the board. Players must launch at least one piece for every teammate.
- **Race:** Move pieces around the outer track. **✕ Safe boxes** protect both teams; on unsafe squares, lone opponents can be captured once the team has launched all 10 pieces.
- **Earn a bow:** Capture an opposing piece to earn the **🏹 Bow** and unlock the inner spiral.
- **Build groups:** Collect pieces in the inner path as groups of 4, 2, 2, 1, and 1. A group moves in steps equal to the roll divided by the group size.
- **Capture in the inner path:** Equal groups capture when they land exactly on each other. A larger group captures a smaller group by landing on or passing it.
- **Win:** Use exact rolls to finish each piece, and bring all 10 pieces home before the opposing team.

![Kattam 10 board](https://github.com/user-attachments/assets/318bcf72-2bc3-4640-8ca6-e30ae5a96e73)

The current rules and implementation of the game work as follows.

### Teams and turns

- Two teams, Red and Green, each have **10 shared pieces** and **1–5 players**. Seats can be human or computer-controlled.
- Teams can choose distinct piece colors from red, green, blue, purple, orange and pink.
- Players alternate between teams. Each player takes their own turn, but moves their team’s shared pieces.
- On the first round, each player takes up to three consecutive turns. Rolling a 1 ends that player's opening turns after the current turn. Later rounds have one turn per player.
- Each turn begins with one roll. Players must use all their roll values; if they cannot, the turn is forfeited and its moves are undone. A cape earned during the turn is retained.

### Remote play

- Start the server with `npm start` and open it at an address other players can reach. Choose the game name, equal team sizes, team names and colors, and each player's name and controller, then start the game. The creator owns the first human seat; other human players use the room link to claim their seats. Copy the room link or use **Copy WhatsApp invite** to copy an invitation message with the game link. A turn waits for an unclaimed human seat rather than timing out. Computer seats play automatically.
- Each player claims one seat using their own browser and can change only their own name. The first player to claim a seat on each team becomes its leader. Leaders can transfer leadership to a human teammate, change a claimed teammate between human and computer control, and choose their team color.
- Players can request computer-controlled seats after the game starts. One request for each team is needed, and both team leaders must approve. Computer-seat requests close once either team has launched all ten pieces; unclaimed human seats remain available. New players inherit the seat's progress.
- A human player's device plays a warning after two minutes on their turn. After five minutes, the turn is forfeited unless the leader has switched the seat to computer control. Browser sound requires interaction and may be muted.
- Seat ownership is stored in a browser cookie; clearing it or using a different browser loses access to that seat. Rooms and games are kept in server memory and are lost when the server restarts. Use HTTPS for remote play.

### Dice and entry

- Two sticks each show **0–3**. Add their values; two zeros count as **12**.
- Rolling **1, 5, 6, or 12** earns another roll. Each capture also earns another roll.
- Before earning a cape, three 5s rolled in the same turn become one 1, which grants a cape but does not itself grant an extra roll.
- A player must roll a **1** to earn their **🦸 cape** before they can move.
- Once they have a cape, a **1 or 5** can bring a piece onto the board.
- Every teammate must launch at least one previously unlaunched piece. The game reserves pieces as necessary to make this possible.

### Outer track and captures

- Pieces move forward by the value of the roll. **✕ squares are safe** and can be shared by both teams.
- Outside safe squares, two or more opposing pieces block a landing.
- Until a team has launched all 10 pieces, it cannot land on an opponent outside safe squares.
- Once all 10 have launched, landing on a lone opponent on an unsafe square sends that piece back to start. A previously launched piece remains marked as launched when sent back.
- A player’s first capture earns that player a **🏹 bow**. Without one, their pieces continue looping rather than entering the inner path.
- Entry into the spiral from the outer track requires an exact roll. A piece 2 steps away can enter with a 2, not a 3; a roll cannot split its steps between pieces.

### Inner path

- A player with a bow can move eligible pieces into the inner path. Pieces collect and form groups in this order: **4, 2, 2, 1, 1**.
- A group moves **roll ÷ group size** squares, so the roll must be divisible by the group’s size.
- A pair can also use two 1s to move 1 square, or two 5s to move 5 squares.
- On the contested stem, equal-sized groups capture by landing exactly on one another. A larger group captures a smaller one by landing on or passing it.
- A smaller group cannot pass a larger opposing group, but it can share its square. It must stop there until its team’s next turn. If the larger group moves away first, the smaller group is captured.
- Captured group pieces return to start. The U-shaped part of the inner path is safe.

### Winning

A group needs an **exact roll** to finish. The first team to get all 10 pieces home wins.
