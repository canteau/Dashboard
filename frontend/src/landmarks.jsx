// Monuments évocateurs par pays (tracés SVG maison, viewBox 48×36) : l'horloge affiche celui du pays de la ville choisie.
const D = {
  cathedral: "M6 34V14h8v20M34 34V14h8v20M6 14l4-6 4 6M34 14l4-6 4 6M14 34V20h20v14M18 34v-6a6 6 0 0112 0v6M24 8v6M21 11h6M4 34h40",
  bigben: "M20 34V10h8v24M19 10h10l-5-7zM22 15h4v5h-4zM20 34h8M14 34h20",
  colosseum: "M4 34V14c0-3 40-3 40 0v20M4 34h40M10 34v-8a2 2 0 014 0v8M20 34v-8a2 2 0 014 0v8M30 34v-8a2 2 0 014 0v8M4 22h40",
  brandenburg: "M6 34V12h36v22M4 12h40M8 8h32M12 12v22M20 12v22M28 12v22M36 12v22M4 34h40",
  sagrada: "M6 34V16l2-10 2 10v18M14 34V12l2-9 2 9v22M22 34V8l2-6 2 6v26M30 34V12l2-9 2 9v22M38 34V16l2-10 2 10v18",
  parthenon: "M4 12h40L24 4zM8 14h32M10 14v20M18 14v20M26 14v20M34 14v20M4 34h40",
  windmill: "M24 34V16M18 34l3-18h6l3 18zM24 16L10 8M24 16l14 8M24 16l-8 14M24 16l8-14",
  torii: "M4 8c8 3 32 3 40 0M8 14h32M12 12v22M36 12v22M24 11v3",
  pagoda: "M24 3v4M14 11h20l-3-4H17zM16 19h16l-3-4H19zM12 27h24l-3-4H15zM8 34h32l-3-4H11z",
  taj: "M14 34V20h20v14M16 20a8 8 0 0116 0M24 6v4M4 34V16M44 34V16M4 12v4M44 12v4M20 34v-6h8v6",
  pyramids: "M2 34L20 8l18 26zM24 34L34 20l12 14zM2 34h44",
  onion: "M24 3v4M24 7c-5 4-6 8-6 13h12c0-5-1-9-6-13zM11 14v3M11 17c-3 2-4 5-4 8h8c0-3-1-6-4-8zM37 14v3M37 17c-3 2-4 5-4 8h8c0-3-1-6-4-8zM6 34V25h36v9",
  liberty: "M14 34h20M17 34v-6h14v6M20 28l2-11h4l2 11M24 17v-3M21 14h6M21 14l-2-4M24 14v-5M27 14l2-4M27 18l6-7V7M31 7h4l-1-4h-2z",
  cntower: "M24 3v26M22 29h4M18 21h12v4H18zM20 34h8M22 34l2-8 2 8",
  opera: "M4 34h40M6 34c0-12 8-20 16-24-2 8-2 16 0 24M22 34c0-10 4-18 14-22-1 8 0 16 2 22M30 34c4-6 8-8 12-8",
  mosque: "M10 34V18h28v16M14 18a10 10 0 0120 0M24 4v4M6 34V12M6 8v4M42 34V12M42 8v4M20 34v-6a4 4 0 018 0v6",
  christ: "M24 3v8M10 11h28M24 11v11M20 34l4-12 4 12zM14 34h20",
  globe: "M24 4a15 15 0 100 30 15 15 0 000-30zM9 19h30M24 4c-8 8-8 22 0 30M24 4c8 8 8 22 0 30",
};

const BY_CODE = {};
const add = (k, codes) => codes.split(" ").forEach((c) => { BY_CODE[c] = k; });
add("cathedral", "FR BE LU CH AT PL IE PT");
add("bigben", "GB"); add("colosseum", "IT VA"); add("brandenburg", "DE"); add("sagrada", "ES"); add("parthenon", "GR");
add("windmill", "NL"); add("torii", "JP"); add("pagoda", "CN TW HK KR VN TH SG"); add("taj", "IN"); add("pyramids", "EG");
add("onion", "RU UA BY"); add("liberty", "US"); add("cntower", "CA"); add("opera", "AU NZ"); add("christ", "BR");
add("mosque", "MA TN DZ TR SA AE IQ IR JO LB SY PK QA KW");

// Anciens réglages sans code pays : on retrouve le pays par son nom français ou anglais
const NAMES = {
  FR: "france", GB: "royaume-uni|united kingdom|angleterre|england", IT: "italie|italy", DE: "allemagne|germany", ES: "espagne|spain", GR: "grece|greece",
  NL: "pays-bas|netherlands", JP: "japon|japan", CN: "chine|china", IN: "inde|india", EG: "egypte|egypt", RU: "russie|russia",
  US: "etats-unis|united states", CA: "canada", AU: "australie|australia", BR: "bresil|brazil", MA: "maroc|morocco", TR: "turquie|turkey",
  BE: "belgique|belgium", CH: "suisse|switzerland", AT: "autriche|austria", PL: "pologne|poland", PT: "portugal", IE: "irlande|ireland",
  TN: "tunisie|tunisia", DZ: "algerie|algeria", SA: "arabie saoudite|saudi arabia", AE: "emirats arabes unis|united arab emirates",
  KR: "coree du sud|south korea", TW: "taiwan", VN: "vietnam", TH: "thailande|thailand", UA: "ukraine", LU: "luxembourg", NZ: "nouvelle-zelande|new zealand",
};
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function landmarkKey(city) {
  let code = String(city?.country_code || "").toUpperCase();
  if (!code && city?.country) {
    const n = norm(city.country);
    code = Object.keys(NAMES).find((c) => NAMES[c].split("|").some((x) => x === n)) || (n.length === 2 ? n.toUpperCase() : "");
  }
  return BY_CODE[code] || "globe";
}

export function Landmark({ city, className = "" }) {
  const k = landmarkKey(city);
  return (
    <svg className={`lm ${className}`} viewBox="0 0 48 36" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={D[k]} />
    </svg>
  );
}
