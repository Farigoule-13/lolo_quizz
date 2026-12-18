// Déduit le type de réponse attendue (date, nombre, lieu, personne, titre, mot, autre).
// Sert à l'indice de l'écran « Joker ? » de Tous en scène (v0.3). Résultat à vérifier à la relecture.
import { normalize } from '../core/text.js';

const LIEU_Q = /\b(ou |dans quel(le)? (pays|ville|region|continent|ocean|mer|departement|etat|ile)|quel(le)? (pays|ville|capitale|region|continent|ocean|mer|fleuve|riviere|montagne|ile|desert|lac)|capitale)\b/;
const PERSONNE_Q = /\b(qui |quel(le)? (acteur|actrice|chanteur|chanteuse|ecrivain|auteur|autrice|peintre|joueur|joueuse|president|roi|reine|personnage|realisateur|realisatrice|compositeur|scientifique|inventeur|sportif|sportive|pilote|groupe))\b/;
const TITRE_Q = /\b(quel(le)? (film|serie|livre|roman|chanson|album|tableau|oeuvre|jeu|emission|opera|piece|titre|saga|dessin anime))\b/;
const DATE_Q = /\b(en quelle annee|quelle annee|en quel siecle|quel siecle|quand |a quelle date|en quelle decennie)\b/;
const NOMBRE_Q = /\b(combien|quel (age|nombre|pourcentage|score)|quelle (distance|hauteur|longueur|taille|duree|vitesse|superficie|temperature))\b/;

export function inferTypeReponse(question, answer) {
  const q = normalize(question) + ' ';
  const a = String(answer ?? '').trim();
  if (DATE_Q.test(q) || /^(en )?(1[0-9]{3}|20[0-9]{2})$/.test(a) || /^[0-9]{1,2}e siecle$/i.test(a) || /siecle/i.test(a) && /^[ivxlc0-9]+e? /i.test(a)) return 'date';
  if (NOMBRE_Q.test(q) || /^[\d\s.,]+(%|km|m|kg|g|ans?|jours?|heures?|minutes?|cm|°c?)?$/i.test(a)) return 'nombre';
  if (TITRE_Q.test(q)) return 'titre';
  if (PERSONNE_Q.test(q)) return 'personne';
  if (LIEU_Q.test(q)) return 'lieu';
  return 'autre';
}
