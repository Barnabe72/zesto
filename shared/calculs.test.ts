// Tests des calculs repris de Softr : lancer avec « npm test ».
// Un test qui échoue ici veut dire que les heures ou les semaines affichées ne correspondraient plus à Softr / Airtable.

import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ajouterJoursIso,
  calculerHeures,
  derniereSemaineComptee,
  estResponsable,
  grouperAnniversaires,
  moisJourNaissance,
  weekKey,
} from "./calculs.js";
import type { Employee, RecapSemaine } from "./types.js";

test("weekKey : même résultat que WEEKNUM() d'Airtable (semaine commençant le dimanche)", () => {
  assert.equal(weekKey("2026-01-01"), "1-2026"); // jeudi 1er janvier
  assert.equal(weekKey("2026-01-03"), "1-2026"); // samedi
  assert.equal(weekKey("2026-01-04"), "2-2026"); // dimanche : nouvelle semaine
  assert.equal(weekKey("2026-11-28"), "48-2026"); // samedi
  assert.equal(weekKey("2026-11-29"), "49-2026"); // dimanche
  assert.equal(weekKey("2026-12-31"), "53-2026");
});

test("derniereSemaineComptee : dernier vendredi strictement passé, lundi au dimanche", () => {
  // Mercredi 2 décembre 2026 -> vendredi 27 novembre (semaine 48), du 23/11 au 29/11
  assert.deepEqual(derniereSemaineComptee("2026-12-02"), { numero: "48", annee: 2026, du: "23/11", au: "29/11" });
  // Un vendredi : la semaine en cours n'est pas encore comptée -> vendredi précédent
  assert.equal(derniereSemaineComptee("2026-11-27").du, "16/11");
  // Samedi : le vendredi d'hier est compté
  assert.equal(derniereSemaineComptee("2026-11-28").du, "23/11");
});

test("estResponsable : poste contenant « responsable », sans tenir compte de la casse", () => {
  assert.equal(estResponsable("Responsable "), true);
  assert.equal(estResponsable("responsable logistique"), true);
  assert.equal(estResponsable("Agent "), false);
  assert.equal(estResponsable(null), false);
});

const salarie = (poste: string): Employee =>
  ({ poste, cumulHeuresMajorees: 3600, cumulHeuresMajoreesCadre: -1800 }) as unknown as Employee;
const recap = (travaille: number, theorique: number): RecapSemaine =>
  ({ tempsTravaille: travaille, heuresTheoriques: theorique }) as unknown as RecapSemaine;

test("calculerHeures : objectif = maximum, effectué = somme, cumul Cadre pour les responsables", () => {
  const h = calculerHeures("2026-12-02", salarie("Agent "), [recap(10 * 3600, 35 * 3600), recap(5 * 3600, 35 * 3600)]);
  assert.equal(h.semaine, "49");
  assert.equal(h.objectif, 35 * 3600);
  assert.equal(h.effectue, 15 * 3600);
  assert.equal(h.cumul, 3600);
  assert.equal(calculerHeures("2026-12-02", salarie("Responsable "), []).cumul, -1800);
});

test("calculerHeures : pas de ligne de récap -> objectif et effectué vides, pas de fiche -> cumul vide", () => {
  const h = calculerHeures("2026-12-02", null, []);
  assert.equal(h.objectif, null);
  assert.equal(h.effectue, null);
  assert.equal(h.cumul, null);
});

test("moisJourNaissance : formats saisis dans Airtable", () => {
  assert.equal(moisJourNaissance("10/11/2005"), "11-10");
  assert.equal(moisJourNaissance("1.2.1990"), "02-01");
  assert.equal(moisJourNaissance("1990-02-01"), "02-01");
  assert.equal(moisJourNaissance("29/02"), "02-29");
  assert.equal(moisJourNaissance("31/02/1990"), null);
  assert.equal(moisJourNaissance("pas une date"), null);
});

test("grouperAnniversaires : aujourd'hui, demain, sinon le prochain", () => {
  const p = (id: string, name: string, md: string) => ({ id, name, md });
  const g1 = grouperAnniversaires([p("a", "Zoé", "12-02"), p("b", "Alice", "12-02"), p("c", "Léo", "12-03")], "2026-12-02");
  assert.deepEqual(g1.today.map((x) => x.name), ["Alice", "Zoé"]);
  assert.deepEqual(g1.tomorrow.map((x) => x.name), ["Léo"]);
  assert.equal(g1.prochain, null);

  const g2 = grouperAnniversaires([p("a", "Léa", "01-15"), p("b", "Hugo", "03-01")], "2026-12-02");
  assert.deepEqual(g2.prochain, { date: "2027-01-15", noms: ["Léa"] });
  assert.equal(ajouterJoursIso("2026-12-31", 1), "2027-01-01");
});
