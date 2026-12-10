// Trust each named authority rather than the entire *.gov.br namespace.
export const officialHostGroups = [
  ["planalto.gov.br", "www.planalto.gov.br"],
  ["bcb.gov.br", "www.bcb.gov.br"],
  ["consumidor.gov.br", "www.consumidor.gov.br"],
  ["gov.br", "www.gov.br"],
  ["stf.jus.br", "www.stf.jus.br", "portal.stf.jus.br", "noticias.stf.jus.br"],
  ["stj.jus.br", "www.stj.jus.br", "scon.stj.jus.br", "processo.stj.jus.br"],
  ["bibliotecadigital.mj.gov.br"],
  ["camara.leg.br", "www.camara.leg.br", "www2.camara.leg.br"],
  ["senado.leg.br", "www.senado.leg.br", "legis.senado.leg.br"],
  ["in.gov.br", "www.in.gov.br"],
];

// Validates the URL allowlist only. Fetchers must enforce DNS and redirect policy.
export function officialUrl(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !officialHostGroups.flat().includes(url.hostname)) {
    throw new Error(`URL oficial não permitida: ${url.origin}`);
  }
  return url;
}

export function isRegisteredDocument(source, value) {
  const url = officialUrl(value);
  url.hash = "";
  return source.sources.some(({ url: endpoint }) => {
    const known = officialUrl(endpoint);
    known.hash = "";
    return known.href === url.href;
  });
}

export function authorityScope(url) {
  const hosts = officialHostGroups.find((group) => group.includes(url.hostname));
  // On the shared federal portal, the first path component identifies the authority.
  const agency = hosts?.includes("www.gov.br") ? url.pathname.split("/")[1]?.toLowerCase() : "";
  return [hosts?.[0], agency].join("/");
}
