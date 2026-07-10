-- Remove as tabelas órfãs TempoSerie/TempoPassagem (estavam vazias: nunca foram
-- escritas pela app). Os tempos ToF/cronómetro vivem em RegistoPassagem.tempo,
-- que é agora a fonte única lida pelas estatísticas, lista de atletas e ficha.
DROP TABLE IF EXISTS "TempoSerie";
DROP TABLE IF EXISTS "TempoPassagem";
