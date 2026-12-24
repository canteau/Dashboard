- Pour chercher des tickets, utilise jira_jira_search_issues avec une requête JQL.
- « SSMA » (ou un autre mot en majuscules) est une clé de projet : project = SSMA.
- « affectés à moi » : assignee = currentUser(). « ouverts » : resolution = Unresolved (ou statusCategory != Done).
- « par priorité » : ORDER BY priority DESC. Exemple complet :
  project = SSMA AND assignee = currentUser() AND resolution = Unresolved ORDER BY priority DESC
- Ne mets dans la JQL que les critères demandés.
