# Architecture des routes du front (ADP-131)

Routeur : `react-router-dom` (`BrowserRouter`), déclaré dans `src/App.tsx`. Les URLs sont en français.

## Routes

| Route                   | Page                   | Accès                       | Statut                             |
| ----------------------- | ---------------------- | --------------------------- | ---------------------------------- |
| `/`                     | `HomePage` (landing)   | public                      | en place                           |
| `/login`                | `LoginPage`            | public                      | en place                           |
| `/register`             | `RegisterPage`         | public                      | en place                           |
| `/choix-role`           | `ChooseRolePage`       | session sans rôle (Google)  | en place                           |
| `/dashboard`            | `DashboardPage`        | connecté                    | en place                           |
| `/profil-artisan`       | `ArtisanProfilePage`   | connecté (artisan)          | en place                           |
| `/demandes`             | `InterventionsPage`    | connecté (client / artisan) | en place                           |
| `/demandes/nouvelle`    | `NewInterventionPage`  | connecté (client)           | en place                           |
| `/demandes/:id/envoyer` | `SendInterventionPage` | connecté (client)           | en place                           |
| `/admin/*`              | `AdminPage`            | rôle `admin`                | en place (validation des artisans) |

Routes prévues, non implémentées (voir les tickets ADP) : recherche d'artisans (ADP-156), fiche publique d'un artisan (ADP-158), devis (ADP-169 à 171), boîte de réception artisan (ADP-172), modification et annulation d'une demande (ADP-173), planning (ADP-175, 177), suivi d'intervention (ADP-179).

## Gardes d'accès

Les gardes sont des composants wrapper (`src/components/`). Ils lisent la session Better Auth via `useAuth()` (`src/context/`).

- `RoleGate` : enveloppe toutes les routes. Si la session est chargée mais que `role === null` (inscription Google sans choix), redirige vers `/choix-role`. Affiche une erreur avec bouton « Réessayer » si la session ne peut pas être vérifiée.
- `ProtectedRoute` : sans session, redirige vers `/login` (l'URL d'origine est gardée dans `location.state.from` et réutilisée après connexion).
- `AdminRoute` : sans session, `/login` ; session non admin, redirige vers `/`.
- Le `Header` est masqué sur `/` (la landing a sa propre navigation).

Les gardes ne remplacent pas le contrôle du back : l'API renvoie `401`/`403` (middlewares `requireAuth` / `requireRole`).

## Flux principaux

- Inscription : `/register` puis `/dashboard`. Avec Google : `/choix-role` puis `/dashboard` (ou `/admin`).
- Demande d'intervention (client) : `/demandes/nouvelle` (création du brouillon) puis `/demandes/:id/envoyer` (choix des artisans) puis `/demandes`.

## Appels API

Centralisés dans `src/lib/api.ts` (base `VITE_API_URL`, cookies `credentials: 'include'`) et `src/lib/auth-client.ts` (Better Auth).
