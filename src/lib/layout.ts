import type { Motif } from "@/components/Decor";

// Cuadrícula tipo "bento": cada día tiene su forma.
// desktop: 8 columnas × 7 filas. mobile: 4 columnas × 15 filas. Formato: fila / columna / fila fin / columna fin.
export type TileSpec = { desk: string; mob: string; color: "r" | "g" | "w" | "a"; motif: Motif };

export const TILES: Record<number, TileSpec> = {
  1: { desk: "1 / 1 / 3 / 3", mob: "1 / 1 / 3 / 3", color: "g", motif: "star" },
  2: { desk: "1 / 3 / 3 / 4", mob: "1 / 3 / 3 / 4", color: "r", motif: "tree" },
  3: { desk: "1 / 4 / 2 / 6", mob: "1 / 4 / 2 / 5", color: "w", motif: "snow" },
  4: { desk: "1 / 6 / 3 / 7", mob: "2 / 4 / 4 / 5", color: "r", motif: "ornament" },
  5: { desk: "1 / 7 / 2 / 9", mob: "3 / 1 / 4 / 3", color: "w", motif: "gift" },
  6: { desk: "2 / 4 / 3 / 6", mob: "3 / 3 / 5 / 4", color: "g", motif: "bell" },
  7: { desk: "2 / 7 / 4 / 9", mob: "4 / 1 / 6 / 3", color: "g", motif: "holly" },
  8: { desk: "3 / 1 / 5 / 2", mob: "4 / 4 / 5 / 5", color: "r", motif: "candy" },
  9: { desk: "3 / 2 / 5 / 4", mob: "5 / 3 / 7 / 5", color: "w", motif: "ornament" },
  10: { desk: "3 / 4 / 5 / 5", mob: "6 / 1 / 7 / 2", color: "r", motif: "star" },
  11: { desk: "3 / 5 / 4 / 7", mob: "6 / 2 / 7 / 3", color: "w", motif: "snow" },
  // Aniversario: tan grande como el 25.
  12: { desk: "4 / 5 / 6 / 7", mob: "7 / 1 / 9 / 5", color: "a", motif: "heart" },
  13: { desk: "4 / 7 / 6 / 8", mob: "9 / 1 / 10 / 3", color: "r", motif: "tree" },
  14: { desk: "4 / 8 / 6 / 9", mob: "9 / 3 / 10 / 4", color: "w", motif: "bell" },
  15: { desk: "5 / 1 / 6 / 3", mob: "9 / 4 / 10 / 5", color: "g", motif: "holly" },
  16: { desk: "5 / 3 / 7 / 4", mob: "10 / 1 / 12 / 2", color: "r", motif: "star" },
  17: { desk: "5 / 4 / 6 / 5", mob: "10 / 2 / 12 / 4", color: "w", motif: "candy" },
  18: { desk: "6 / 1 / 7 / 2", mob: "10 / 4 / 11 / 5", color: "r", motif: "snow" },
  19: { desk: "6 / 2 / 7 / 3", mob: "11 / 4 / 12 / 5", color: "w", motif: "ornament" },
  20: { desk: "6 / 4 / 7 / 5", mob: "12 / 1 / 13 / 3", color: "g", motif: "gift" },
  21: { desk: "6 / 5 / 7 / 7", mob: "12 / 3 / 13 / 4", color: "w", motif: "bell" },
  22: { desk: "7 / 1 / 8 / 2", mob: "12 / 4 / 14 / 5", color: "w", motif: "star" },
  23: { desk: "7 / 2 / 8 / 4", mob: "13 / 1 / 14 / 2", color: "g", motif: "holly" },
  24: { desk: "7 / 4 / 8 / 7", mob: "13 / 2 / 14 / 4", color: "r", motif: "candy" },
  25: { desk: "6 / 7 / 8 / 9", mob: "14 / 1 / 16 / 5", color: "g", motif: "tree" },
};
