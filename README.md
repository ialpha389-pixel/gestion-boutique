# GestionBoutique

Application de gestion d'une boutique d'habillement (TP universitaire) :
vêtements, chaussures et accessoires. Catalogue, stock, inventaires, ventes,
caisse, alertes, réassort et assistant IA Gemini.

- **Backend** : Django 6.1 + Django REST Framework (API REST JSON, SQLite)
- **Frontend** : Angular 22 (composants standalone, signals, SCSS)
- **Base de données** : SQLite
- **IA** : Google Gemini via `google-genai` (appelé uniquement depuis Django)
- **Devise** : franc congolais (FC)

---

## 1. Fonctionnalités

- **Authentification** : connexion par token DRF, déconnexion, comptes
  administrateur / vendeur, désactivation des comptes, rôles et routes protégées.
- **Utilisateurs** : création, modification, activation/désactivation, attribution
  des rôles (administrateur uniquement).
- **Catalogue** : catégories, fournisseurs, produits (image, prix, seuil
  d'alerte, catégorie, fournisseur), recherche et filtres.
- **Stock** : entrées, sorties, ajustements, historique filtrable par produit,
  type et période. Chaque opération crée un `MouvementStock`.
- **Inventaires** : session de comptage, quantités théoriques/physiques,
  écarts, clôture avec ajustement automatique du stock.
- **Ventes** : point de vente (ticket, quantités, total), validation,
  annulation avec restauration du stock, reçu imprimable.
- **Paiements** : espèces, mobile money, carte bancaire.
- **Caisse** : ouverture avec fond de caisse, suivi des ventes, clôture,
  montant théorique et écart.
- **Alertes** : génération automatique en cas de stock faible ou de rupture,
  sans doublons, résolution et historique.
- **Réassort** : demandes de réapprovisionnement, validation/refus par
  l'administrateur (sans modification automatique du stock).
- **Tableaux de bord** : statistiques administrateur (CA, stock, alertes,
  graphiques, meilleures ventes) et vendeur (activité personnelle, caisse).
- **Assistant IA** : questions en français sur le stock, les ruptures, les
  seuils et les ventes. Gemini ne peut jamais modifier les données.

---

## 2. Structure du projet

```
GestionBoutique/
├── backend/
│   ├── config/                 # settings, urls, wsgi/asgi
│   ├── accounts/               # Utilisateur, auth, permissions
│   ├── catalog/                # Categorie, Fournisseur, Produit
│   ├── inventory/              # MouvementStock, InventaireSession,
│   │                           # LigneInventaire, DemandeReassort
│   ├── sales/                  # Vente, LigneVente, Paiement, SessionCaisse
│   ├── alerts/                 # Alerte + intégration Gemini
│   ├── core/                   # TimeStampedModel, pagination, mixins,
│   │                           # tableaux de bord, commande seed_demo
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   └── src/app/
│       ├── core/               # modèles TS, services HTTP, guards, interceptors
│       ├── shared/             # composants réutilisables, pipes (FC, dates)
│       ├── layout/             # coquille : sidebar + barre supérieure
│       └── features/           # auth, dashboard, users, products, categories,
│                               # suppliers, stock, inventories, sales, cash,
│                               # alerts, reassort, assistant
├── Classes.jpeg                # diagramme de classes UML
├── cas d'utilisation.jpeg      # diagramme de cas d'utilisation
└── README.md
```

---

## 3. Installation

Prérequis : Python 3.14, Node.js 22+ et npm.

### Backend

```powershell
cd backend
py -3.14 -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python manage.py migrate
python manage.py createsuperuser
```

Variables de `.env` :

| Variable | Rôle |
| --- | --- |
| `DJANGO_SECRET_KEY` | Clé secrète Django |
| `DJANGO_DEBUG` | `True` en développement |
| `DJANGO_ALLOWED_HOSTS` | Hôtes autorisés |
| `DJANGO_DB_PATH` | Chemin de la base SQLite (défaut : `backend/db.sqlite3`) |
| `DJANGO_CORS_ALLOWED_ORIGINS` | Origines CORS autorisées (défaut : frontend local) |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | Origines de confiance CSRF |
| `GEMINI_API_KEY` | Clé Google Gemini (assistant IA) |
| `GEMINI_MODEL` | Modèle Gemini (défaut : `gemini-3.5-flash-lite`) |

La clé Gemini se crée sur https://aistudio.google.com/apikey. Si elle est
absente, l'application fonctionne normalement : seul l'assistant affiche un
message explicite.

### Frontend

```powershell
cd frontend
npm install
```

---

## 4. Données de démonstration

La commande suivante crée (une seule fois) un administrateur, un vendeur, des
catégories, des fournisseurs, des produits avec stock initial, une caisse
ouverte pour le vendeur et une vente de démonstration :

```powershell
cd backend
.venv\Scripts\activate
python manage.py seed_demo
```

Comptes créés par la commande :

| Compte | Identifiant | Mot de passe |
| --- | --- | --- |
| Administrateur | `admin` | `Admin@123` |
| Vendeur | `vendeur` | `Vendeur@123` |

Ces données ne sont jamais créées automatiquement au démarrage.

---

## 5. Démarrage

```powershell
# Terminal 1 - API Django
cd backend
.venv\Scripts\activate
python manage.py runserver

# Terminal 2 - application Angular
cd frontend
npm start
```

- Frontend : http://localhost:4200
- API : http://localhost:8000/api/v1/
- Admin Django : http://localhost:8000/admin/

---

## 6. API REST (aperçu)

Toutes les routes exigent un token (`Authorization: Token <token>`) sauf la
connexion et le contrôle de santé.

| Domaine | Routes principales |
| --- | --- |
| Auth | `POST /accounts/login/`, `POST /accounts/logout/`, `GET /accounts/me/` |
| Utilisateurs | `/accounts/users/` (+ `activer/`, `desactiver/`) |
| Catalogue | `/catalog/categories/`, `/catalog/fournisseurs/`, `/catalog/produits/` |
| Stock | `/inventory/mouvements/` (+ `entree/`, `sortie/`, `ajustement/`) |
| Inventaires | `/inventory/inventaires/` (+ `demarrer/`, `{id}/comptage/`, `{id}/cloturer/`) |
| Réassort | `/inventory/demandes/` (+ `{id}/valider/`, `{id}/refuser/`) |
| Ventes | `/sales/ventes/` (+ `{id}/valider/`, `{id}/annuler/`, `{id}/recu/`) |
| Paiements | `/sales/paiements/` |
| Caisse | `/sales/caisses/` (+ `courante/`, `ouvrir/`, `{id}/cloturer/`) |
| Alertes | `/alerts/alertes/` (+ `{id}/resoudre/`, `generer/`) |
| Assistant IA | `POST /alerts/assistant/` (`{"question": "..."}`) |
| Tableaux de bord | `/dashboard/admin/`, `/dashboard/vendeur/` |
| Santé | `GET /health/` |

Règles vérifiées côté backend : prix, totaux et stocks recalculés par Django,
stock jamais négatif, vente validée une seule fois, transactions atomiques
pour le stock et les ventes, permissions par rôle.

---

## 7. Tests

```powershell
# Backend : 41 tests (dont 10 scénarios d'audit de bout en bout :
# permissions, produit/image, stock, vente/annulation, caisse, inventaire,
# alertes, tableaux de bord, CORS, assistant Gemini simulé)
cd backend
.venv\Scripts\activate
python manage.py test

# Vérifications Django
python manage.py check
python manage.py makemigrations --check --dry-run

# Frontend : compilation de production
cd frontend
npm run build
```

---

## 8. Déploiement en production (Nginx + Gunicorn)

Le build Angular de production remplace `environment.ts` par
`environment.prod.ts` : l'API est appelée en URL relative `/api/v1`, servie
par le même domaine que l'application (pas de CORS nécessaire).

```powershell
cd frontend
npm run build          # génère dist/frontend/browser
```

Côté serveur (Ubuntu, Python 3.12+, Nginx) :

- installer les dépendances Python : `pip install -r backend/requirements.txt`
  (inclut Gunicorn) ;
- renseigner `backend/.env` avec `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`
  (IP ou domaine), une `DJANGO_SECRET_KEY` aléatoire,
  `DJANGO_DB_PATH=/var/lib/gestionboutique/db.sqlite3` et `GEMINI_API_KEY` ;
- exécuter `python manage.py migrate`, `collectstatic` et `seed_demo`, puis
  remplacer les mots de passe de démonstration par des mots de passe forts ;
- lancer Gunicorn : `gunicorn config.wsgi:application --bind 127.0.0.1:8000 --workers 3` ;
- Nginx sert `dist/frontend/browser` (avec fallback SPA vers `index.html`),
  `/static/` et `/media/`, et relaie `/api/` et `/admin/` vers Gunicorn.

Le pare-feu n'ouvre que les ports 22 (SSH), 80 (HTTP) et 443 (HTTPS).

---

## 9. Choix techniques

- Le stock n'est modifié que par des `MouvementStock` : même le stock initial
  saisi à la création d'un produit crée une entrée tracée.
- Les montants utilisent `DecimalField` ; Angular affiche les montants en FC.
- Les sessions d'inventaire clôturées sont en lecture seule et leurs écarts
  sont appliqués via des mouvements `AJUSTEMENT`.
- Une vente validée génère une sortie de stock par ligne ; son annulation
  génère les entrées compensatoires.
- Un vendeur doit avoir une caisse ouverte pour valider une vente.
- Gemini reçoit un résumé des données (stock, ruptures, seuils, meilleures
  ventes) et ne dispose d'aucun droit d'écriture.
