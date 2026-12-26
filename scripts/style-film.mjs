// Vidéos paysage racontées comme un film : la scène du début, et le retour dans cette scène à la fin.
// Pour l'ajouter à un autre format : son nom dans FILM, puis "intro" et "retour" dans sa consigne (ecrire-long.mjs).
export const FILM = ['protege'];
export const STYLE_FILM = `ÉCRITURE COMME UN FILM (c'est ce qui retient la personne) :
- LA SCÈNE ("intro") : au présent, en « tu », une petite histoire que la personne reconnaît comme la sienne. Chaque phrase est UN PLAN de caméra, 3 à 16 mots : 1) un lieu, un moment ou un geste ; 2) un détail que l'on voit ou que l'on entend ; 3) ce qui arrive sur le téléphone ; 4) ce que l'autre dit, entre guillemets, avec les mots exacts d'une vraie conversation ; 5) le doigt qui hésite, ou le geste fait trop vite ; 6) la seconde où tout bascule. Coupe LÀ, sans expliquer. Puis une dernière phrase annonce le sujet de la vidéo.
  Exemples de ton, à ne JAMAIS recopier : « Il est neuf heures du soir, tu ranges la boutique. », « Ton téléphone vibre sur la table. », « C'est ta cousine. Enfin, c'est son numéro. ». La vie d'Afrique francophone : la cour, le marché, le zémidjan, la boutique, le bureau, la salle de classe. Aucun nom de famille, aucun vrai nom d'opérateur.
- LE RETOUR ("retour") : à la fin, on revient dans la MÊME scène, au même instant, avec le même détail. Cette fois, la personne fait le bon geste. 3 ou 4 phrases courtes. La dernière est simple et calme, sans morale.
- ENTRE LES DEUX : reviens au moins une fois à la scène (« Souviens-toi du message de ta cousine »). Une idée par phrase, 6 à 18 mots. Varie : une phrase très courte après une longue.
- Parle comme on parle : « le code à six chiffres », « un SMS », « le voleur ». Jamais « chiffre à six positions », « message texte », « usurpateur », « en toutes circonstances ». Relis chaque phrase à voix haute : si personne ne la dirait, réécris-la.
- Les heures et les sommes s'écrivent en lettres (« neuf heures du soir »), jamais avec un chiffre.
- INTERDIT : « Imagine », « tranquillement chez toi », « Bienvenue », « dans cette vidéo », « à l'ère du numérique », « de nos jours », « il est important de », « plus que jamais », « véritable ».`;

const CREUX = /\bimagine[zr]?\b|tranquillement chez toi|bienvenue|dans cette vidéo|ère (du )?numérique|de nos jours|il est important de|plus que jamais|\bvéritables?\b|à \S+ positions|messages? textes?\b|usurpateur|en toutes circonstances/i;
const phrases = (t) => (String(t ?? '').match(/[^.!?…]+[.!?…]+/g) ?? []).map((x) => x.trim());
const nb = (x) => x.split(/\s+/).filter(Boolean).length;
export const filmPb = (j) => {
  const pb = [];
  const p = phrases(j.intro);
  if (p.length < 6) pb.push(`intro : ${p.length} phrases, il en faut 6 à 8 courtes (une scène, un plan par phrase)`);
  if (p.length && nb(p[0]) > 14) pb.push(`première phrase trop longue (${nb(p[0])} mots) : un lieu, un moment ou un geste, 3 à 12 mots`);
  const longue = p.slice(0, -1).find((x) => nb(x) > 22);
  if (longue) pb.push(`phrase trop longue dans la scène : « ${longue.slice(0, 60)}… »`);
  if (!/\b(tu|ton|ta|tes|toi)\b|\bt['’]/i.test(p.slice(0, 4).join(' '))) pb.push('la scène doit être racontée en « tu »');
  const m = JSON.stringify(j).match(CREUX);
  if (m) pb.push(`phrase toute faite « ${m[0]} »`);
  return pb;
};
