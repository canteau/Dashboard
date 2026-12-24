outils : confluence_confluence_search, confluence_confluence_list_pages_in_space, confluence_confluence_search_space_by_name, confluence_confluence_list_spaces, confluence_confluence_get_page
- « les pages X » = pages dont le titre contient X : confluence_confluence_search avec la requête CQL  type = page AND title ~ "X"
- « les pages que j'ai créées » : confluence_confluence_search avec la CQL  type = page AND creator = currentUser() ORDER BY created DESC
- Si l'utilisateur parle d'un espace (« dans l'espace IA »), cherche d'abord sa clé avec confluence_confluence_search_space_by_name, puis liste ses pages avec confluence_confluence_list_pages_in_space.
- Ne devine jamais une clé d'espace ni un identifiant de page.
