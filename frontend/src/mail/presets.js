// Réglages connus par fournisseur ; l'utilisateur peut toujours les modifier.
const make = (name, smtpPort, smtpSecurity) => ({ imap: `imap.${name}`, pop3: `pop.${name}`, smtp_host: `smtp.${name}`, smtp_port: smtpPort, smtp_security: smtpSecurity });
const PROVIDERS = {
  "gmail.com": make("gmail.com", "587", "starttls"), "googlemail.com": make("gmail.com", "587", "starttls"),
  "orange.fr": make("orange.fr", "465", "ssl"), "wanadoo.fr": make("orange.fr", "465", "ssl"), "free.fr": make("free.fr", "465", "ssl"),
};
const BLANK = { in_host: "", in_port: "", in_ssl: true, smtp_host: "", smtp_port: "", smtp_security: "starttls" };

// Les champs serveur suivent l'adresse tant qu'ils n'ont pas été modifiés à la main ; adresse retirée = réglages retirés.
export function followAddress(form, touched) {
  if (!form.email.trim()) return { ...form, ...BLANK };
  const p = PROVIDERS[(form.email.split("@")[1] || "").trim().toLowerCase()];
  const auto = p ? { in_host: p[form.protocol], in_port: form.protocol === "imap" ? "993" : "995", in_ssl: true, smtp_host: p.smtp_host, smtp_port: p.smtp_port, smtp_security: p.smtp_security } : BLANK;
  const next = { ...form };
  for (const k of Object.keys(BLANK)) if (!touched[k]) next[k] = auto[k];
  return next;
}
