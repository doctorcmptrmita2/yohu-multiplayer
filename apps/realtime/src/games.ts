/** Aktif oyun modüllerini kayıt defterine ekler. Yeni oyun = bir satır daha. */
import { registerGame } from "@yohu/game-core";
import {
  fourDropModule,
  chessModule,
  drawGuessModule,
  ticTacToeModule,
} from "@yohu/games-logic";

export function registerAllGames(): void {
  registerGame(fourDropModule);
  registerGame(chessModule);
  registerGame(drawGuessModule);
  registerGame(ticTacToeModule);
}
