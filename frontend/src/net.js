// Une panne réseau se reconnaît au message (gateway, navigateur ou Electron) ; un refus d'identifiants n'en est pas une.
const NETWORK = /name resolution|name or service not known|getaddrinfo|network is unreachable|no route to host|connection (refused|reset|timed out)|connexion impossible|injoignable|n'a pas répondu à temps|timed out|timeout|connecterror|errno -?(2|3|101|110|111|113)\b|ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK|CONNECTION|ADDRESS_UNREACHABLE|TIMED_OUT|PROXY)/i;

export const isNetworkError = (message) => NETWORK.test(String(message || ""));
