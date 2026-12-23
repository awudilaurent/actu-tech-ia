// Format du script du jour (data/AAAA-MM-JJ.json). Chaque scène = un gabarit animé + une phrase de voix off.
export type Source = {nom: string; date?: string; url?: string; via?: string; viaUrl?: string}; // via : le média qui a relayé la source officielle

type Base = {
  voix?: string; // texte lu par la voix off (et affiché en sous-titres)
  info?: number; // numéro de l'info (1, 2, 3) : couleur et compteur « INFO 2/3 »
  afrique?: boolean; // affiche le badge AFRIQUE
  source?: Source; // affichée en bas de l'écran pendant la scène
  illustration?: string; // objet illustré imposé (robot, telephone, argent…), sinon choisi selon les mots
  pose?: string; // pose du présentateur (salut, pointe, telephone, hanches, idee)
};

export type Scene = Base & (
  | {gabarit: 'titreChoc'; surtitre?: string; lignes: string[]; surligne?: number}
  | {gabarit: 'titreInfo'; titre: string; surtitre?: string; etapes?: {icone: string; texte: string}[]}
  | {gabarit: 'entreprise'; nom: string; titre: string; couleur?: string}
  | {gabarit: 'chiffre'; valeur: number; decimales?: number; prefixe?: string; suffixe?: string; legende?: string}
  | {gabarit: 'comparaison'; titre: string; gauche: Colonne; droite: Colonne; ecart?: string}
  | {gabarit: 'chronologie'; titre?: string; etapes: {date: string; texte: string}[]}
  | {gabarit: 'citation'; texte: string; auteur: string; role?: string}
  | {gabarit: 'pointsCles'; titre: string; points: string[]}
  | {gabarit: 'fin'; titre: string}
  | {gabarit: 'choc'; titre: string; motCle?: string; contexte?: string; valeur?: number; suffixe?: string} // « L'info choc » (image seule)
  | {gabarit: 'vrai'; ecran: string} // « La tech en vrai » (src/Vrai.tsx)
);

export type Colonne = {label: string; valeur: number; affiche: string};

export type Script = {
  date: string;
  edition?: 'matin' | 'midi' | 'soir' | 'vrai'; // matin : 3 infos ; midi : « Le Zoom » (1 info) ; soir : « Le Flash » (5 infos express)
  statut?: 'exemple' | 'brouillon' | 'a_valider' | 'valide'; // exemple / brouillon : bandeau rouge ; a_valider : vidéo propre, mais publication bloquée
  titreYoutube?: string;
  scenes: Scene[];
};
