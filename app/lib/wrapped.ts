import {currentCoachName} from "./coach-change";

/** «Si la temporada acabase hoy»: lo que ha pasado hasta ahora, guardado en quini_wrapped. */
export type WrappedSnapshot = {
  rounds: number;
  /** Partidos disputados hasta ahora (para «41 de 83»). */
  matches?: number;
  positions: Record<string, number>;
  highest: string[];
  lowest: string[];
  firstCoach: string | null;
  coachCards: {name: string, cards: number} | null;
  assistantCoachCards: {name: string, cards: number} | null;
  assistantCoachExpulsions: string | null;
  firstDelegate: string | null;
  delegateCards: {name: string, cards: number} | null;
  dinio: "SI" | "NO" | null;
  /** El repaso deja de mostrarse cuando termina esta jornada de QuiniDerio… */
  untilRound?: number;
  /** …o, como red de seguridad, en esta fecha. */
  expiresAt?: string;
};

const DONE = new Set(["finished", "final", "suspended", "postponed", "cancelled"]);
/** Termina cuando la jornada `untilRound` tiene partidos y todos están acabados (o suspendidos/aplazados). */
export function wrappedExpired(snap: WrappedSnapshot, untilRoundStatuses: string[], now = Date.now()): boolean {
  if (snap.expiresAt && Date.parse(snap.expiresAt) <= now) return true;
  if (!snap.untilRound) return false;
  return untilRoundStatuses.length > 0 && untilRoundStatuses.every(s => DONE.has(String(s)));
}

/** Equipos de cada liga (los mismos que en `teamData`): sirve para dibujar el puesto de cada Derio sobre su tabla. */
export const WRAPPED_TEAM_SIZE: Record<string, number> = {"Derio A": 18, "Derio B": 18, "Derio Fem": 16, "Derio Fem B": 16, "Juvenil A": 18, "Juvenil B": 16, "Cadete B": 15};

export type WrappedSeason = Partial<{
  positions: Record<string, string>;
  highest: string; lowest: string;
  firstCoach: string; coachCards: string;
  assistantCoachExpulsions: string; assistantCoachCards: string;
  firstDelegate: string; delegateCards: string;
}>;

export type WrappedPlayer = {userId: string, name: string, hits: number, season: WrappedSeason | null, dinio: string, hasPic: boolean};

export type WrappedLine = {key: string, label: string, guess: string, actual: string, points: number, max: number, state: "hit" | "miss" | "pending"};
export type WrappedScore = {
  player: WrappedPlayer;
  teams: WrappedLine[]; extras: WrappedLine[];
  teamPoints: number; extraPoints: number; seasonPoints: number; total: number;
  exact: number;
};

const same = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().toLocaleLowerCase("es") === b.trim().toLocaleLowerCase("es");

export function wrappedScore(player: WrappedPlayer, snap: WrappedSnapshot, teamOrder: string[]): WrappedScore {
  const s = player.season || {};
  const teams: WrappedLine[] = teamOrder.map(team => {
    const guess = s.positions?.[team] || "";
    const actual = snap.positions[team];
    const hit = !!actual && Number(guess) === actual;
    return {key: team, label: team, guess: guess ? guess + "º" : "—", actual: actual ? actual + "º" : "—", points: hit ? 20 : 0, max: 20, state: !actual ? "pending" : hit ? "hit" : "miss"};
  });
  const pick = (key: string, label: string, guess: string | undefined, actual: string | null, max: number, many?: string[]): WrappedLine => {
    const list = many || (actual ? [actual] : []);
    if (!list.length) return {key, label, guess: guess || "—", actual: "Sin decidir", points: 0, max, state: "pending"};
    const hit = list.some(a => same(a, guess));
    return {key, label, guess: guess || "—", actual: list.join(" / "), points: hit ? max : 0, max, state: hit ? "hit" : "miss"};
  };
  const extras = [
    pick("highest", "Derio más arriba", s.highest, null, 10, snap.highest),
    pick("lowest", "Derio más abajo", s.lowest, null, 10, snap.lowest),
    pick("firstCoach", "1er entrenador expulsado", s.firstCoach && currentCoachName(s.firstCoach), snap.firstCoach, 15),
    pick("coachCards", "Entrenador con más tarjetas", s.coachCards && currentCoachName(s.coachCards), snap.coachCards?.name || null, 15),
    pick("assistantCoachExpulsions", "1er 2º entrenador expulsado", s.assistantCoachExpulsions, snap.assistantCoachExpulsions, 5),
    pick("assistantCoachCards", "2º entrenador con más tarjetas", s.assistantCoachCards, snap.assistantCoachCards?.name || null, 5),
    pick("firstDelegate", "1er delegado expulsado", s.firstDelegate, snap.firstDelegate, 15),
    pick("delegateCards", "Delegado con más tarjetas", s.delegateCards, snap.delegateCards?.name || null, 15),
    pick("dinio", "¿Dimitirá Dinio?", player.dinio ? (player.dinio === "SI" ? "SÍ" : "NO") : "", snap.dinio ? (snap.dinio === "SI" ? "SÍ" : "NO") : null, 5),
  ];
  const teamPoints = teams.reduce((n, l) => n + l.points, 0);
  const extraPoints = extras.reduce((n, l) => n + l.points, 0);
  return {player, teams, extras, teamPoints, extraPoints, seasonPoints: teamPoints + extraPoints, total: player.hits + teamPoints + extraPoints, exact: teams.filter(t => t.state === "hit").length};
}

/** Orden de la clasificación: puntos, luego aciertos de quiniela, luego nombre. Empatados comparten puesto. */
export function rankScores(scores: WrappedScore[], by: (s: WrappedScore) => number): Array<WrappedScore & {rank: number}> {
  const sorted = [...scores].sort((a, b) => by(b) - by(a) || b.player.hits - a.player.hits || a.player.name.localeCompare(b.player.name, "es"));
  let rank = 0, prev = Number.NaN;
  return sorted.map((s, i) => {const v = by(s); if (v !== prev) {rank = i + 1; prev = v} return {...s, rank}});
}
