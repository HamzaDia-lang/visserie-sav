// =====================================================================
//  CONFIGURATION — les deux seules valeurs à remplir.
//  Elles se trouvent dans Supabase : Project Settings > API Keys.
//  Ces deux valeurs peuvent être publiques : l'accès aux données est
//  protégé par les codes définis à l'installation.
// =====================================================================
window.VISSERIE_CONFIG = {
  // Adresse du projet, par exemple : "https://abcdefghijklmnop.supabase.co"
  url: "https://eoarxregfmsuhaibckbw.supabase.co",
  // Clé publique (« Publishable key »), commence par sb_publishable_
  cle: "sb_publishable_kJF1Hx3YLT8jXZQ70AjAnQ_TuDQ5KfI",
  // Données lourdes de la borne (images, modèles 3D). Vide : elles sont servies par le site lui-même.
  // Pour les servir depuis Supabase Storage : "https://eoarxregfmsuhaibckbw.supabase.co/storage/v1/object/public/borne/"
  donnees: "https://donnees.local/borne/"
};
