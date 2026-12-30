/** Palabras y formas que no deben aparecer en textos visibles (voseo y regionalismos). */
export const PROHIBIDAS = [
  /\bvos\b/i, /\bche\b/i, /\bacá\b/i, /\bturnos?\b/i, /\bseñas?\b/i, /\bpibes?\b/i, /\bgüey\b/i, /\bpana\b/i,
  /\bchévere\b/i, /\bplata\b/i, /\bdale\b/i, /\bjoya\b/i,
  // Voseo: tenés, querés, podés, reservá, llamá, elegí…
  /\b(tenés|querés|podés|sabés|reservá|llamá|elegí|probá|escribí|avisá|venís|mirá|revisá|decime|contame|escribile|pedile)(?![\p{L}])/iu,
];
