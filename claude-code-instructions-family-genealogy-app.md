# Claude Code Instructions: Family Genealogy Web Application

## Project Overview

Build a standalone, full-stack family genealogy web application with the following core goals:

- **Interactive family tree visualization** (dynamic diagram with pan/zoom/expand)
- **Comprehensive person profiles** with vital records, documents, and photos
- **Multi-user collaboration** with role-based permissions
- **Bilingual support** (English + Hebrew, including RTL layout)
- **Public welcome page** with private, login-protected tree and data

Target scale: **500+ people** in the family tree.

---

## Tech Stack

### Frontend
- **Framework**: React 18+ with TypeScript
- **Routing**: React Router v6
- **State Management**: Zustand or React Query (TanStack Query) for server state
- **Tree Visualization**: Use **d3.js** for the interactive family tree diagram. Specifically, use d3-hierarchy with a custom layout to render ancestor/descendant trees with pan, zoom, click-to-expand, and node detail popups.
- **UI Library**: Tailwind CSS + shadcn/ui components for a clean, modern design
- **i18n**: react-i18next for bilingual support (English + Hebrew), with automatic RTL support when Hebrew is active
- **File Upload**: react-dropzone for document/photo uploads

### Backend
- **Runtime**: Node.js with Express.js (TypeScript)
- **API**: RESTful JSON API (consider GraphQL only if query complexity demands it later)
- **Authentication**: Passport.js with JWT tokens (access + refresh tokens)
- **File Storage**: Local filesystem initially, with abstraction layer to swap to S3/Cloudflare R2 later
- **Validation**: Zod for request validation

### Database
- **Database**: PostgreSQL 15+
- **ORM**: Prisma
- **Key reasoning**: Genealogy data is highly relational (person ↔ relationships ↔ events ↔ documents). PostgreSQL handles recursive queries (WITH RECURSIVE) needed for ancestor/descendant traversal efficiently.

### Deployment Target
- **Hosting**: Designed for deployment on Vercel (frontend) + Railway or Render (backend + DB), or a single VPS with Docker Compose
- **Provide a `docker-compose.yml`** for local development and self-hosting

---

## Database Schema

Design the following tables using Prisma schema. All tables include `id` (UUID), `createdAt`, `updatedAt`.

### Core Tables

#### `User`
- `email` (unique, string)
- `passwordHash` (string)
- `displayName` (string)
- `role` (enum: `ADMIN`, `EDITOR`, `VIEWER`)
- `preferredLanguage` (enum: `EN`, `HE`, default `EN`)
- `isActive` (boolean, default true)

#### `Person`
- `firstName` (string)
- `lastName` (string)
- `maidenName` (string, nullable)
- `gender` (enum: `MALE`, `FEMALE`, `OTHER`, `UNKNOWN`)
- `birthDate` (date, nullable) — store as ISO date, allow partial dates (year only, year+month)
- `birthPlace` (string, nullable)
- `deathDate` (date, nullable)
- `deathPlace` (string, nullable)
- `isLiving` (boolean, default true) — important for privacy controls
- `biography` (text, nullable)
- `occupation` (string, nullable)
- `education` (string, nullable)
- `militaryService` (string, nullable)
- `immigration` (text, nullable) — freeform: origin country, destination, year, ship name, etc.
- `profilePhotoId` (FK to Document, nullable)
- `createdBy` (FK to User)
- `updatedBy` (FK to User)

**Bilingual fields**: For `firstName`, `lastName`, `maidenName`, `birthPlace`, `deathPlace`, `occupation`, `biography` — store both English and Hebrew versions. Use a convention like:
- `firstNameEn`, `firstNameHe`
- `lastNameEn`, `lastNameHe`
- etc.

Or use a JSON field `translations` per record. **Recommended: use separate columns** (e.g., `firstNameEn`, `firstNameHe`) for type safety and queryability.

#### `Relationship`
- `personId` (FK to Person)
- `relatedPersonId` (FK to Person)
- `type` (enum: `PARENT_CHILD`, `SPOUSE`)
- `marriageDate` (date, nullable — only for SPOUSE)
- `marriagePlace` (string, nullable)
- `divorceDate` (date, nullable)
- `isActive` (boolean, default true — for current vs. former spouse)

**Important**: Store relationships directionally. For a parent-child: `personId` = parent, `relatedPersonId` = child. Create a database constraint or application logic to prevent duplicate/conflicting relationships.

#### `Document`
- `personId` (FK to Person)
- `type` (enum: `BIRTH_CERTIFICATE`, `MARRIAGE_CERTIFICATE`, `DEATH_CERTIFICATE`, `CENSUS_RECORD`, `PHOTO`, `MILITARY_RECORD`, `IMMIGRATION_RECORD`, `OTHER`)
- `title` (string)
- `description` (text, nullable)
- `filePath` (string — relative path in storage)
- `mimeType` (string)
- `fileSize` (integer, bytes)
- `uploadedBy` (FK to User)
- `year` (integer, nullable — for sorting/filtering)

#### `Event`
- `personId` (FK to Person)
- `type` (enum: `BIRTH`, `DEATH`, `MARRIAGE`, `DIVORCE`, `IMMIGRATION`, `MILITARY_SERVICE`, `EDUCATION`, `OCCUPATION`, `RESIDENCE`, `OTHER`)
- `date` (date, nullable)
- `endDate` (date, nullable — for ranges like military service)
- `place` (string, nullable)
- `placeEn` / `placeHe` (bilingual)
- `description` (text, nullable)
- `descriptionEn` / `descriptionHe` (bilingual)

#### `AuditLog`
- `userId` (FK to User)
- `action` (enum: `CREATE`, `UPDATE`, `DELETE`)
- `entityType` (string — e.g., "Person", "Relationship")
- `entityId` (UUID)
- `changes` (JSON — before/after snapshot)
- `timestamp` (datetime)

---

## API Endpoints

### Authentication
```
POST   /api/auth/register        — Admin-only: create new user account
POST   /api/auth/login            — Returns JWT access + refresh tokens
POST   /api/auth/refresh           — Refresh access token
POST   /api/auth/change-password   — Authenticated user changes own password
```

### People
```
GET    /api/people                — List all people (paginated, searchable)
GET    /api/people/:id            — Get person with relationships & documents
POST   /api/people                — Create person (EDITOR+)
PUT    /api/people/:id            — Update person (EDITOR+)
DELETE /api/people/:id            — Soft delete (ADMIN only)
```

### Relationships
```
POST   /api/relationships          — Create relationship (EDITOR+)
PUT    /api/relationships/:id      — Update (EDITOR+)
DELETE /api/relationships/:id      — Delete (ADMIN only)
```

### Documents
```
GET    /api/documents/:id          — Get document metadata
GET    /api/documents/:id/file     — Download/stream file
POST   /api/people/:id/documents   — Upload document to person (EDITOR+)
DELETE /api/documents/:id          — Delete document (ADMIN only)
```

### Tree
```
GET    /api/tree/:personId         — Get tree data centered on a person
       Query params: ?depth=3&direction=both (ancestors, descendants, or both)
       Returns structured JSON for d3 rendering
GET    /api/tree/search?q=name     — Search people in tree
```

### Admin
```
GET    /api/admin/users            — List users (ADMIN)
PUT    /api/admin/users/:id        — Update user role/status (ADMIN)
GET    /api/admin/audit-log        — View audit log (ADMIN)
```

---

## Frontend Pages & Components

### Public Pages (no auth required)
1. **Landing Page** (`/`)
   - Hero section with family name/crest/photo
   - Brief description of the family tree project
   - "Login" and "Request Access" buttons
   - Language switcher (EN/HE) in header

2. **Login Page** (`/login`)
   - Email + password form
   - "Forgot password" link (sends reset email or directs to admin)

### Private Pages (auth required)

3. **Dashboard** (`/dashboard`)
   - Summary stats: total people, total documents, recent changes
   - Quick search bar
   - "Recently added" or "Recently updated" people
   - Shortcuts to key sections

4. **Family Tree View** (`/tree` and `/tree/:personId`)
   - **This is the centerpiece of the app.**
   - Full-screen interactive d3.js tree diagram
   - Default view: centered on a configurable "root person"
   - Features:
     - Pan and zoom (mouse drag + scroll wheel)
     - Click node → expand/collapse children or parents
     - Hover node → tooltip with name, dates, photo thumbnail
     - Click node detail button → slide-out panel or navigate to person profile
     - Search overlay to find and center on any person
     - Toggle between: ancestors view, descendants view, full tree
     - Color coding by generation or family branch
     - Minimap for navigation in large trees
   - Each node displays: name, birth/death years, small profile photo
   - Spouse nodes connected with horizontal line (=), parent-child with vertical lines
   - Responsive: on mobile, show a simplified vertical list/tree with expand/collapse

5. **Person Profile** (`/people/:id`)
   - Header: profile photo, full name (both languages), birth–death dates
   - Tabs or sections:
     - **Overview**: key facts, biography, occupation, military, immigration
     - **Family**: parents, spouse(s), children — clickable links to their profiles
     - **Timeline**: chronological list of life events
     - **Documents & Photos**: gallery grid of attached documents, click to view/download
     - **Edit** (for EDITOR/ADMIN): inline edit form or edit mode toggle
   - "View in Tree" button — navigates to tree centered on this person

6. **People Directory** (`/people`)
   - Searchable, sortable, paginated table/list of all people
   - Columns: name, birth year, death year, relationship summary
   - Filters: living/deceased, surname, generation
   - Click row → person profile

7. **Add/Edit Person** (`/people/new`, `/people/:id/edit`)
   - Form with all Person fields (bilingual inputs side by side)
   - Relationship picker: "Add parent", "Add spouse", "Add child" — search existing people or create new
   - Document/photo upload area
   - Save → validates and redirects to person profile

8. **Admin Panel** (`/admin`)
   - User management: list users, change roles, deactivate accounts
   - Invite new user (generates invite link or sends email)
   - Audit log viewer: who changed what, when
   - Data export (GEDCOM format if feasible, or JSON)

### Shared Components
- **AppHeader**: logo, navigation, language switcher, user menu (profile, logout)
- **LanguageSwitcher**: EN/HE toggle, persists preference
- **ProtectedRoute**: wrapper that redirects to login if not authenticated
- **PersonCard**: reusable card showing person summary (used in search results, family lists)
- **DocumentUploader**: drag-and-drop area with preview
- **SearchBar**: global search with autocomplete, searches people by name

---

## Key Feature Details

### Interactive Tree Diagram (d3.js)

This is the most complex component. Implementation approach:

1. **Data structure** from API:
```typescript
interface TreeNode {
  id: string;
  name: string;        // display name based on current language
  birthYear?: number;
  deathYear?: number;
  gender: string;
  photoUrl?: string;
  spouses: TreeNode[];
  children: TreeNode[];
  parents: TreeNode[];
}
```

2. **Rendering approach**:
   - Use `d3.tree()` layout for hierarchical positioning
   - Custom rendering: each node is an SVG group (`<g>`) with:
     - Rounded rectangle or circle as background
     - Text for name and years
     - Small `<image>` for profile photo
     - Expand/collapse indicator (+/−) if node has hidden children/parents
   - Links rendered as smooth curves (`d3.linkVertical()` or custom paths)
   - Spouse connections: horizontal double-line between partners, children branch from the midpoint

3. **Interaction**:
   - `d3.zoom()` for pan/zoom on the SVG container
   - Click handlers on nodes for expand/collapse and navigation
   - Transition animations when expanding/collapsing branches
   - Lazy loading: initially load 3 generations, fetch more on expand

4. **Performance for 500+ nodes**:
   - Don't render all 500+ nodes at once
   - Implement virtual rendering: only render nodes visible in viewport + buffer
   - Collapse distant branches by default
   - Use Web Workers for layout calculation if needed

### Bilingual / RTL Support

- All UI text in translation files: `locales/en.json`, `locales/he.json`
- When Hebrew is active:
  - Set `dir="rtl"` on `<html>` element
  - Tailwind RTL plugin or `rtl:` variant for directional styles
  - Navigation, forms, and layouts flip appropriately
- Person data: show the active language's fields, with the other language as secondary/subtitle
- Tree diagram: node text alignment adjusts based on language direction

### Role-Based Access Control

| Action | VIEWER | EDITOR | ADMIN |
|--------|--------|--------|-------|
| View tree & profiles | ✅ | ✅ | ✅ |
| Search & browse | ✅ | ✅ | ✅ |
| Download documents | ✅ | ✅ | ✅ |
| Add/edit people | ❌ | ✅ | ✅ |
| Upload documents | ❌ | ✅ | ✅ |
| Manage relationships | ❌ | ✅ | ✅ |
| Delete anything | ❌ | ❌ | ✅ |
| Manage users | ❌ | ❌ | ✅ |
| View audit log | ❌ | ❌ | ✅ |

Enforce on both frontend (hide UI elements) and backend (middleware checks).

### Privacy Considerations

- Living people (`isLiving = true`): consider hiding exact birth dates from VIEWER role, showing only birth year
- Document access: all authenticated users can view, but consider watermarking sensitive documents
- Public landing page must NOT expose any personal data

---

## Project Structure

```
family-tree/
├── docker-compose.yml
├── .env.example
│
├── client/                    # React frontend
│   ├── package.json
│   ├── tsconfig.json
│   ├── vite.config.ts         # Use Vite for fast builds
│   ├── public/
│   │   └── locales/
│   │       ├── en.json
│   │       └── he.json
│   ├── src/
│   │   ├── main.tsx
│   │   ├── App.tsx
│   │   ├── api/               # API client functions (axios/fetch wrappers)
│   │   ├── auth/              # Auth context, login, protected routes
│   │   ├── components/
│   │   │   ├── layout/        # Header, Footer, Sidebar
│   │   │   ├── tree/          # TreeView, TreeNode, TreeControls
│   │   │   ├── person/        # PersonCard, PersonProfile, PersonForm
│   │   │   ├── documents/     # DocumentUploader, DocumentGallery
│   │   │   └── common/        # SearchBar, LanguageSwitcher, etc.
│   │   ├── pages/
│   │   │   ├── Landing.tsx
│   │   │   ├── Login.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── TreePage.tsx
│   │   │   ├── PeoplePage.tsx
│   │   │   ├── PersonPage.tsx
│   │   │   └── AdminPage.tsx
│   │   ├── hooks/             # Custom hooks (useAuth, useTree, usePerson)
│   │   ├── i18n/              # i18next configuration
│   │   ├── types/             # TypeScript interfaces
│   │   └── utils/             # Helpers, date formatting, etc.
│   └── index.html
│
├── server/                    # Express backend
│   ├── package.json
│   ├── tsconfig.json
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── seed.ts            # Seed script with sample family data
│   ├── src/
│   │   ├── index.ts           # Express app entry point
│   │   ├── config/            # Environment, DB connection
│   │   ├── middleware/
│   │   │   ├── auth.ts        # JWT verification
│   │   │   ├── roles.ts       # Role-based access middleware
│   │   │   └── upload.ts      # Multer config for file uploads
│   │   ├── routes/
│   │   │   ├── auth.ts
│   │   │   ├── people.ts
│   │   │   ├── relationships.ts
│   │   │   ├── documents.ts
│   │   │   ├── tree.ts
│   │   │   └── admin.ts
│   │   ├── services/          # Business logic layer
│   │   │   ├── auth.service.ts
│   │   │   ├── person.service.ts
│   │   │   ├── tree.service.ts
│   │   │   └── document.service.ts
│   │   ├── utils/
│   │   │   ├── jwt.ts
│   │   │   ├── password.ts    # bcrypt hashing
│   │   │   └── audit.ts       # Audit logging helper
│   │   └── types/
│   └── uploads/               # Local file storage (gitignored)
│
└── README.md
```

---

## Implementation Order

Build in this sequence to have a working app at each stage:

### Phase 1: Foundation
1. Initialize monorepo with `client/` and `server/` directories
2. Set up PostgreSQL with Docker Compose
3. Define Prisma schema and run initial migration
4. Build auth system: register, login, JWT, middleware
5. Create seed script with 10-20 sample family members and relationships

### Phase 2: Core Data
6. Build People CRUD API endpoints
7. Build Relationships API endpoints
8. Build People directory page (list, search, filter)
9. Build Person profile page (view mode)
10. Build Add/Edit person forms with bilingual inputs

### Phase 3: The Tree
11. Build tree data API endpoint (recursive query for ancestors + descendants)
12. Build the d3.js interactive tree component
13. Implement pan, zoom, click-to-expand
14. Add search-in-tree functionality
15. Optimize for 500+ nodes (lazy loading, viewport culling)

### Phase 4: Documents & Media
16. Set up file upload with Multer
17. Build document upload UI (drag-and-drop)
18. Build document gallery on person profile
19. Add profile photo support

### Phase 5: Collaboration & Polish
20. Build admin panel (user management, audit log)
21. Implement i18n with Hebrew translations and RTL support
22. Build the public landing page
23. Add responsive/mobile layouts
24. Add data export functionality (JSON, optionally GEDCOM)

### Phase 6: Deployment
25. Write production Dockerfiles for client and server
26. Configure environment variables for production
27. Set up CI/CD pipeline (GitHub Actions)
28. Deploy to chosen hosting platform

---

## Environment Variables (.env.example)

```env
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/familytree

# JWT
JWT_SECRET=your-secret-key-change-in-production
JWT_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

# Server
PORT=3001
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173

# File Storage
UPLOAD_DIR=./uploads
MAX_FILE_SIZE=10485760  # 10MB

# Admin Setup
ADMIN_EMAIL=admin@family.com
ADMIN_PASSWORD=change-me-immediately
```

---

## Design Guidelines

- **Color palette**: Clean, modern — neutral grays and whites with a warm accent color (e.g., teal or warm blue). Avoid heavy dark themes for readability of dense genealogical data.
- **Typography**: System font stack or Inter/IBM Plex Sans for clean readability
- **Tree nodes**: Rounded rectangles with subtle shadows, profile photo on the left, name + dates on the right. Male/female nodes can have a subtle color tint (light blue/light pink) or just an icon indicator.
- **Spacing**: Generous whitespace, especially in data-dense views like the tree and directory
- **Responsive**: Tree should be usable on tablet; directory and profiles should work on mobile
- **Transitions**: Smooth animations when expanding tree branches, switching languages, opening panels

---

## Additional Notes

- **GEDCOM**: Consider supporting GEDCOM import/export in a later phase. GEDCOM is the standard format for genealogical data exchange. There are npm packages like `parse-gedcom` that can help.
- **Search**: For 500+ people, implement database-level full-text search (PostgreSQL `tsvector`) rather than client-side filtering.
- **Backups**: Include a database backup script in the deployment setup.
- **Testing**: Write integration tests for critical paths: auth flow, CRUD operations, tree traversal query. Use Vitest for frontend, Jest + Supertest for backend.
- **Accessibility**: Ensure the tree diagram has keyboard navigation and ARIA labels. Not all users will be able to use mouse-based pan/zoom.
