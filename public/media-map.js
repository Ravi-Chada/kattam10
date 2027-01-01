// Replace a mapping with () => ({src: 'media/sounds/example.mp3'}) to use a file.
const MEDIA_MAP = {
  [GAME_EVENTS.DICE_ROLLED]: ({roll}) => ({frequency: 300 + roll * 30}),
  [GAME_EVENTS.PIECE_MOVED]: () => ({frequency: 520}),
  [GAME_EVENTS.PIECE_CAPTURED]: () => ({frequency: 900})
};
