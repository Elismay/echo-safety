# Echo Safety

**Report emergencies. Coordinate response. Support communities.**

Echo Safety is a community emergency-reporting and disaster-response web application. It helps people submit incident reports, view incidents on a map, monitor local weather, and coordinate approved volunteers and response teams.

> **Project status:** This repository currently implements a browser-based prototype. Authentication and application data use mock/local browser storage; there is no production backend or cross-device synchronization.

[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Framer Motion 14](https://img.shields.io/badge/Framer_Motion-14-0055FF)](https://www.framer.com/motion/)
[![MapLibre GL JS 6](https://img.shields.io/badge/MapLibre_GL_JS-6-396CB2)](https://maplibre.org/)

## Table of Contents

- [About Echo Safety](#about-echo-safety)
- [Main Features](#main-features)
- [User Roles and Permissions](#user-roles-and-permissions)
- [Technology Stack](#technology-stack)
- [Application Architecture](#application-architecture)
- [Project Structure](#project-structure)
- [Data Management and Storage](#data-management-and-storage)
- [External API Integration](#external-api-integration)
- [Installation and Setup](#installation-and-setup)
- [Configuration](#configuration)
- [Testing and Code Quality](#testing-and-code-quality)
- [Performance and Optimization](#performance-and-optimization)
- [Screenshots](#screenshots)
- [Future Improvements](#future-improvements)
- [Contributors](#contributors)
- [License](#license)

## About Echo Safety

During emergencies, residents need a clear way to report hazards and responders need a shared view of incidents, weather, and volunteer availability. Echo Safety brings these workflows together in one interface.

The application is intended for community members, approved volunteers, operations managers, and administrators. Its current data and authentication implementation is designed for a local demonstration, not as a secure, multi-user emergency service.

## Main Features

### Emergency Incident Management

- Create and submit reports for floods and heavy rain, snowfall, landslides, wildfires, blocked roads, and infrastructure damage.
- Attach images to incident reports.
- View incident details and the report activity timeline.
- Search, filter, and paginate incident reports.
- Detect nearby reports of the same type and warn about possible duplicates.
- Let administrators verify, process, resolve, or reject reports. A rejection requires a reason.
- Let report creators edit their own pending reports; incident managers can manage reports through the administrative workflow.
- Keep administrative notes separate from the public incident record.

### Authentication and Authorization

- Register and sign in with the application's demo account system.
- Restore a browser-stored session for up to seven days.
- Use guest, protected, administrative, and volunteer route guards.
- Manage regular user accounts, roles, and temporary restrictions through the admin tools.

Authentication is implemented with mock password handling in the browser. It is not suitable for production accounts or sensitive data.

### Volunteer Management

- Submit a volunteer application with profile, skills, experience, assistance types, availability, and operating-area information.
- Review applications as approved or rejected; rejection requires a reason.
- Maintain volunteer profiles, availability, verification status, and suspension state.
- Submit assistance offers for actionable incidents.
- Assign volunteers to missions, track assignment progress, and review submitted completion details.
- Upload private verification evidence for an application or volunteer profile.

### Team Communication

- Create and manage response teams and their membership.
- View team-scoped message history and send messages as an authorized team member.
- Receive notifications for team messages.
- Allow administrators with volunteer-management permission to remove messages.
- Preserve a team's chat history when the team is deactivated; deleting a team removes its linked records.

### Notification System

- Create notifications for new incidents, report status changes, volunteer events, account restrictions, and team messages.
- Mark notifications as read individually, in groups, or for a team chat.
- Navigate from supported notifications to the related report, team, or application view.

### Interactive Map

- Display incident markers and incident details in map popups.
- Search and filter incidents by category, severity, status, and date.
- Switch between street, satellite, and terrain map styles.
- Search for locations using OpenStreetMap's Nominatim service.

### Weather Monitoring

- Search Moroccan locations and load current conditions, 24-hour hourly data, and a seven-day forecast.
- Show weather icons, charts, and condition-based backgrounds.
- Cache weather responses in IndexedDB for up to 72 hours and indicate when cached data is stale.
- Use the browser's online status to distinguish live and offline views.

### Dashboard and Analytics

- Show incident, volunteer, and mission summaries in dashboard cards.
- Render charts with Recharts and animated statistics with shared dashboard components.
- Provide administrator dashboards for incident and volunteer management.

### Internationalization

The interface supports English, French, and Arabic through `i18next` and `react-i18next`. Translation resources are split into namespaces such as `common`, `dashboard`, `reports`, `volunteers`, `notifications`, `admin`, and `settings`. English is the fallback language. The selected language is stored in localStorage; changing to Arabic also sets the document direction to right-to-left.

## User Roles and Permissions

Volunteer status is **not** a separate authentication role. An approved volunteer remains a user with `role: "user"` and `volunteerStatus: "approved"`.

| Account type | Implemented access |
| --- | --- |
| Visitor | Can use routes that are not protected, including incident, map, and weather views. Cannot submit a report, apply, or use protected volunteer workflows. Rejected incidents are excluded from public incident views. |
| User | Can update their own name, create incident reports, and apply for volunteer status. Can edit their own report while it is pending. |
| Approved volunteer | Retains the user role and gains access to the volunteer workspace. Can manage their volunteer profile and availability, make assistance offers, and access teams where they are a member. |
| Operations Manager | Can view and manage incidents and volunteer operations, including teams. Does not receive user-management permissions. Legacy `mini_admin` role values are normalized to this role. |
| Admin | Has user, incident, and volunteer management permissions. Can create, edit, block, unblock, change roles for, and delete eligible regular accounts, as well as administer reports and volunteer workflows. Admin accounts themselves are protected from user-management deletion or changes. |

These are application-level checks in a browser prototype, not server-enforced security controls. Do not rely on them to protect production data.

## Technology Stack

| Area | Technologies |
| --- | --- |
| UI | React 19, React DOM 19 |
| Development and build | Vite 8, `@vitejs/plugin-react` |
| Styling | Tailwind CSS 4 with the Vite plugin; application styles in `src/styles/globals.css` |
| Routing and motion | React Router 7, Framer Motion 14 |
| Icons and charts | Lucide React, Recharts |
| Maps | MapLibre GL JS |
| Localization | i18next, react-i18next |
| Browser persistence | localStorage, IndexedDB |
| Linting and tests | ESLint 10 with React Hooks and React Refresh plugins; Node.js built-in `node:test` |
| Weather data | Open-Meteo Forecast and Geocoding APIs |

The package manifest does not include Oxlint, Supabase, Firebase, or a test-runner package.

## Application Architecture

The main data flow separates React UI, shared state, business rules, and browser persistence:

```mermaid
flowchart LR
  UI["Pages and components"] --> Context["React contexts"]
  Context --> Services["Domain services"]
  Services --> Adapters["Data adapters"]
  Adapters --> LocalStorage[("localStorage")]
  Adapters --> IndexedDB[("IndexedDB")]
  Services --> OpenMeteo["Open-Meteo APIs"]
  MapUI["MapLibre map components"] --> MapTiles["OpenStreetMap and Esri tiles"]
  MapUI --> Nominatim["Nominatim location search"]
```

- **Components and pages** render the application, collect input, and present state.
- **Contexts** provide shared authentication, incident, notification, volunteer, and weather state to React components.
- **Services** implement domain workflows and validation, such as report review, permission checks, volunteer assignments, and weather requests.
- **Adapters** isolate browser storage and persistence operations from domain workflows.
- **Storage and external APIs** provide local browser persistence and third-party map/weather data. The current application does not include an application server or remote database.

## Project Structure

The application is under `src/`; the `echo-safety/` directory is the package directory.

```text
echo-safety/

├── .gitignore
├── public/
│   └── favicon.svg
├── src/
│   ├── assets/                 # Weather background images
│   ├── components/
│   │   ├── common/             # Shared controls, dialogs, charts, weather UI
│   │   ├── icons/
│   │   ├── layout/             # Main layout and sidebar
│   │   ├── map/                # MapLibre map, markers, filters, controls
│   │   └── weather/
│   ├── context/                # React providers and context values
│   ├── data/
│   │   ├── adapters/           # localStorage and IndexedDB adapters
│   │   ├── mock/               # Initial demo users and incident records
│   │   └── storage/            # IndexedDB database setup
│   ├── hooks/                  # Authentication and weather hooks
│   ├── i18n/                   # i18next setup and en/fr/ar resources
│   ├── pages/
│   │   ├── admin/              # Administrative dashboards and management
│   │   ├── auth/               # Login, registration, auth transition
│   │   └── dashboard/          # Reports, map, weather, volunteers, assistance
│   ├── routes/                 # Guest, protected, admin, volunteer guards
│   ├── services/               # Authentication and domain workflows
│   ├── styles/                 # Global styles and Tailwind imports
│   ├── utils/                  # Permissions, formatting, timelines, helpers
│   ├── App.jsx
│   └── main.jsx
├── tests/                      # Node.js built-in test files
├── eslint.config.js
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

Key entry points include `src/main.jsx` for provider setup, `src/App.jsx` for route composition and lazy-loaded pages, `src/services/` for business workflows, and `src/data/adapters/` for persistence.

## Data Management and Storage

| Data | Browser storage | Implementation |
| --- | --- | --- |
| Users and sessions | localStorage (`echo-safety-users`, `echo-safety-session`) | Demo user records and a session expiry timestamp; sessions are set to expire after seven days. |
| Incident reports | localStorage (`echo-safety-incidents`) | Incident records, status, activity history, and references to attached image IDs. |
| Incident images | IndexedDB (`echo-safety-images`, `images` store) | Image blobs are saved separately; incident records retain their IDs. |
| Notifications | localStorage (`echo-safety-notifications`) | User notifications and read state. |
| Volunteer operations | localStorage (`echo-safety-volunteers`) | Versioned collections for applications, profiles, teams, messages, offers, assignments, completions, and incident events. |
| Administrative report notes | localStorage (`echo-safety-incident-admin-notes`) | Notes separate from public incident content. |
| Volunteer verification evidence | IndexedDB (`echo-safety-private-evidence`, `evidence` store) | Evidence blobs and owner/category metadata, accessed through service-level ownership and role checks. |
| Weather cache | IndexedDB (`echo-safety-weather`, `weather-cache` store) | Forecast responses keyed by rounded latitude/longitude coordinates, with a 72-hour expiry. |

localStorage holds small JSON records; IndexedDB holds larger binary files and weather cache records. These stores belong to the current browser and origin. They do not synchronize across users or devices, and clearing site data removes locally stored application data. The prototype does not encrypt these records or provide a server-side security boundary.

## External API Integration

### Open-Meteo

- **Forecast:** `https://api.open-meteo.com/v1/forecast`
- **Geocoding:** `https://geocoding-api.open-meteo.com/v1/search`
- Forecast requests include current conditions, hourly values, daily values, `timezone=auto`, and `forecast_days=7`.
- The geocoding service searches Moroccan locations (`countryCode=MA`) and returns up to eight results for queries of at least two characters.
- Weather results are normalized by `src/services/weatherService.js` and cached locally for 72 hours.
- No Open-Meteo API key or application-specific environment variable is configured in this repository.

### Map data and location search

MapLibre GL JS renders raster tiles from OpenStreetMap for the street style and Esri services for satellite and terrain styles. `src/services/mapService.js` uses the Nominatim search endpoint at `https://nominatim.openstreetmap.org/search` for map location searches. The application does not configure a map API key.

External service availability, attribution, and usage policies are controlled by those providers; the map and weather features require an internet connection for fresh data.

## Installation and Setup

Use a Node.js version supported by Vite 8 and npm. The repository has no Git `origin` configured, so replace `<repository-url>` with the URL supplied by the project owner.

```bash
git clone <repository-url>
cd <cloned-repository>/echo-safety
npm ci
```

Start the development server:

```bash
npm run dev
```

Vite prints the local URL when the server starts (normally `http://localhost:5173`).

Build and preview the production bundle:

```bash
npm run build
npm run preview
```

Run lint:

```bash
npm run lint
```

Run the Node.js test files:

```bash
node --test --test-concurrency=1
```

## Configuration

The repository includes `vite.config.js`, `eslint.config.js`, `index.html`, and the npm manifests. No application `.env` file, `VITE_*` setting, API key, or external database configuration is required by the current source.

The project is initialized with mock user and incident data when the relevant local browser storage is empty. Authentication uses deterministic mock password values in the adapter and must not be used to protect real accounts.

## Testing and Code Quality

Tests use Node.js's built-in `node:test` and are stored in `tests/`. There is currently no `npm test` script in `package.json`; use the direct Node command above.

Latest local verification for this checkout:

| Check | Result |
| --- | --- |
| `npm run lint` | Passed. |
| `npm run build` | Passed. Vite emitted a non-blocking warning that a generated map-related chunk is larger than 500 kB. |
| `node --test --test-concurrency=1` | 20 passed, 13 failed out of 33 tests. All reported failures were in `tests/volunteerSystem.test.js`; the full test suite is not currently green. |

## Performance and Optimization

- Dashboard routes are lazy-loaded with `React.lazy`; the map view and weather charts are also loaded on demand.
- `ChartViewport` uses `IntersectionObserver` to activate chart animations when charts enter the viewport and disables those animations when reduced motion is requested.
- Map and chart areas use responsive layouts and `ResponsiveContainer` where applicable.
- Weather forecasts are cached in IndexedDB and reused until their 72-hour expiry.
- Image object URLs are revoked when image previews and loaded image resources are cleaned up.
- Vite groups Lucide React icons into a separate build chunk. The current production build still reports a large map-related chunk.

## Screenshots

There are no application screenshots in the repository. The files under `src/assets/` are weather-condition backgrounds, not screenshots. Add genuine interface captures under `docs/screenshots/` and link them here when they are available.

## Future Improvements

These are potential next steps, not implemented features:

- Add a production backend such as Supabase or another service to replace browser-only data storage and mock authentication.
- Add server-enforced authorization, secure password storage, and secure handling for private volunteer evidence.
- Add real-time synchronization for team messages and shared incident updates.
- Improve test coverage and resolve the current failures in `volunteerSystem.test.js`.
- Evaluate further code splitting for the large map-related production chunk.
- Expand coordination and resilience features for real emergency-response deployments.

## Contributors

**Elisamy Brahim** appears as the author in the local Git history inspected for this README. No repository hosting URL or contributor profile link is configured in this checkout.

## License

No license has been specified in this repository; a `LICENSE` file is not present.
