# DevSpace – Functional Requirements Document

**Product:** DevSpace – Personal Developer Workspace  
**UI Direction:** Documentation / Notion Inspired  
**Architecture:** Cloudflare-native, Clean Architecture  
**Deployment:** Cloudflare Free Tier  
**Scope:** Personal ownership, public reading, private management

---

# 1. Product Overview

## 1.1 Vision

DevSpace is a personal developer workspace combining a public technical knowledge library and a collection of everyday developer utilities.

The product consists of two primary modules:

**Knowledge Hub**
- React Hooks.
- Code snippets.
- Programming tips and tricks.
- Technical notes.
- Architecture patterns.
- Technical references.

**Developer Tools**
- JSON Parser and Formatter.
- String Compare.
- JWT Decoder.
- Base64 Encoder/Decoder.
- Regex Tester.
- Timestamp Converter.
- Other developer utilities.

## 1.2 Product Goals

- Centralize reusable programming knowledge.
- Organize knowledge through categories and tags.
- Provide documentation-style reading experience.
- Provide fast access to developer utilities.
- Support public knowledge sharing.
- Keep infrastructure costs within Cloudflare Free Tier.
- Maintain modular and extensible architecture.

## 1.3 Out of Scope

- Multi-user collaboration.
- Public registration.
- Comments and reactions.
- AI features.
- Browser extensions.
- File attachments.
- Real-time collaboration.
- Mobile native applications.

# 2. User Roles

## Owner
- Full knowledge management.
- Category and tag management.
- Publish/unpublish.
- Favorites management.
- Access admin dashboard.

## Public Visitor
- Browse published content.
- Search and filter knowledge.
- Use developer tools.
- Copy code.
- Access public documentation.

Public visitors cannot modify knowledge or access drafts.

# 3. Design System & UX Direction

## 3.1 Design Philosophy

Documentation / Notion Inspired.

Design characteristics:
- Minimalist.
- Content-first.
- Neutral color palette.
- Clear typography hierarchy.
- Subtle borders and backgrounds.
- Limited use of cards.
- Documentation-style navigation.
- Code-focused content presentation.

## 3.2 Layout

Desktop:
- Left navigation sidebar.
- Main content area.
- Optional right Table of Contents.

Mobile:
- Collapsible navigation drawer.
- Single-column content.
- Collapsible Table of Contents.
- Responsive code blocks.

## 3.3 Theme

- Light.
- Dark.
- System preference.

## 3.4 Navigation

Global:
- Home.
- Knowledge.
- Developer Tools.
- Favorites.
- Search.
- Admin.
- Settings.

Knowledge navigation:
- Getting Started.
- All Knowledge.
- Categories.
- Tags.
- Favorites.

Developer Tools navigation:
- JSON.
- String.
- Token.
- Regex.
- Date & Time.
- Generators.

# 4. Knowledge Hub

## 4.1 Knowledge Types

- Hook.
- Snippet.
- Tip.
- Trick.
- Note.
- Reference.

## 4.2 Knowledge Fields

- id.
- title.
- slug.
- summary.
- type.
- content_markdown.
- language.
- category_id.
- tags.
- source_url.
- status.
- is_favorite.
- seo_title.
- seo_description.
- created_at.
- updated_at.
- published_at.

## 4.3 Knowledge Operations

- Create.
- Read.
- Update.
- Delete.
- Publish.
- Unpublish.
- Favorite.
- Search.
- Filter.
- Sort.

## 4.4 Category Management

- Create category.
- Edit category.
- Delete category.
- Nested categories.
- Reorder categories.
- Category descriptions.
- Category icons.

## 4.5 Tag Management

- Create.
- Rename.
- Delete.
- Assign multiple tags.
- Filter by tag.

## 4.6 Documentation Detail

Each detail page must support:
- Breadcrumb.
- Title and summary.
- Metadata.
- Markdown content.
- Code blocks.
- Copy code.
- Heading anchors.
- Table of Contents.
- Source references.
- Related content (future).
- Previous/Next navigation (future).

## 4.7 Markdown Support

- Headings H1–H6.
- Paragraph.
- Bold / Italic.
- Lists.
- Tables.
- Blockquotes.
- Links.
- Inline code.
- Fenced code blocks.
- Syntax highlighting.
- Task lists.

## 4.8 Markdown Editor

- Text editing.
- Live preview.
- Split view.
- Markdown toolbar.
- Code language selection.
- Draft saving.
- Publish/unpublish.
- Unsaved changes warning.

# 5. Developer Tools

## 5.1 Tool Architecture

All tools are registered through a central Tool Registry.

Each tool provides:
- Unique ID.
- Slug.
- Name.
- Description.
- Category.
- Icon.
- Keywords.
- Component.
- Availability status.

## 5.2 Common Tool Requirements

- Standardized workspace layout.
- Input and output areas.
- Toolbar.
- Copy.
- Clear.
- Reset.
- Error handling.
- Keyboard shortcuts.
- Responsive layout.
- Local processing where possible.

## 5.3 Initial Tools

### JSON Formatter
- Format.
- Minify.
- Validate.
- Error location.
- Copy output.

### String Compare
- Side-by-side diff.
- Inline diff.
- Added/removed highlighting.
- Ignore whitespace.
- Ignore case.
- Ignore line endings.

### JWT Decoder
- Decode header.
- Decode payload.
- Display claims.
- Display timestamps.
- Expiration warning.
- No signature verification in MVP.
- Client-side only processing.

## 5.4 Future Tools

- JSON Tree Viewer.
- JSON to TypeScript.
- Base64.
- Regex Tester.
- Timestamp Converter.
- UUID Generator.
- Hash Generator.
- XML Formatter.
- YAML Formatter.
- URL Encoder/Decoder.

## 5.5 Privacy

Developer Tools should process input in the browser.

Sensitive inputs must not be transmitted to Worker APIs, stored in D1, or placed in URLs.

# 6. Search & Navigation

## 6.1 Global Search

Search sources:
- Knowledge titles.
- Knowledge summaries.
- Categories.
- Tags.
- Developer Tools.

## 6.2 Command Palette

- Ctrl+K / Cmd+K.
- Search knowledge.
- Open developer tools.
- Navigate pages.
- Keyboard navigation.

## 6.3 Knowledge Filtering

- Type.
- Category.
- Tags.
- Programming language.
- Sorting.
- Pagination.

# 7. Authentication & Authorization

- Single owner account.
- No public registration.
- Secure owner authentication.
- HttpOnly session cookie.
- Protected admin routes.
- Protected write APIs.
- Public read-only access.

# 8. Technical Architecture

## 8.1 Stack

Frontend:
- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui.
- React Router.
- TanStack Query.
- React Hook Form.
- Zod.

Backend:
- Cloudflare Workers.
- Hono.
- Drizzle ORM.
- Cloudflare D1.

Libraries:
- react-markdown.
- remark-gfm.
- Shiki.
- CodeMirror 6.
- diff.
- jose.
- cmdk.
- Lucide React.

## 8.2 Architectural Layers

Domain:
- Entities.
- Value Objects.
- Business Rules.
- Domain Errors.

Application:
- Use Cases.
- Repository Interfaces.
- Application Services.

Infrastructure:
- D1 Repository Adapters.
- Drizzle.
- Authentication Services.
- Cloudflare Adapters.

Presentation:
- React Views.
- Controllers.
- Worker Routes.
- HTTP Middleware.

Domain and Application must not depend on Cloudflare.

## 8.3 Frontend Modules

- Knowledge.
- Tools.
- Search.
- Authentication.
- Admin.
- Settings.

Knowledge and Tools must be independently maintainable.

# 9. Database

Core tables:
- knowledge_items.
- categories.
- tags.
- knowledge_tags.

Category hierarchy should support parent_id.

Developer Tools do not require database persistence for their processing operations.

Owner preferences such as theme and recent tools can be stored locally.

# 10. API

Public:
- GET /api/v1/knowledge.
- GET /api/v1/knowledge/:slug.
- GET /api/v1/categories.
- GET /api/v1/tags.

Authentication:
- POST /api/v1/auth/login.
- POST /api/v1/auth/logout.
- GET /api/v1/auth/me.

Admin:
- POST /api/v1/admin/knowledge.
- PATCH /api/v1/admin/knowledge/:id.
- DELETE /api/v1/admin/knowledge/:id.
- POST /api/v1/admin/knowledge/:id/publish.
- POST /api/v1/admin/knowledge/:id/unpublish.
- Category CRUD.
- Tag CRUD.
- Favorite management.

# 11. Security

- Validate all input.
- Secure authentication.
- CSRF protection.
- Login rate limiting.
- SQL injection prevention.
- Markdown XSS prevention.
- Draft isolation.
- No sensitive tool inputs sent to backend.
- No credentials in frontend bundles.

# 12. Performance

- Cloudflare static asset delivery.
- Lazy-load developer tools.
- Lazy-load heavy editor modules.
- Cache public APIs.
- Paginate knowledge lists.
- Avoid returning Markdown bodies in list responses.
- Optimize Markdown rendering.
- Use appropriate database indexes.

# 13. SEO

- Semantic HTML.
- Unique page titles.
- Meta descriptions.
- Canonical URLs.
- Sitemap.
- Open Graph metadata.
- Published content indexing.
- Draft and admin exclusion.

Consider prerendering public documentation pages for production SEO.

# 14. Deployment

Target:
- Cloudflare Workers Free.
- Cloudflare D1 Free.
- Worker Static Assets.
- workers.dev domain.
- GitHub Free.

Target infrastructure cost: $0/month within free quotas.

# 15. Implementation Roadmap

P0 – Foundation:
- Monorepo.
- TypeScript.
- Cloudflare setup.
- Domain/Application.
- Database migrations.

P1 – Documentation Shell:
- Sidebar.
- Header.
- Content layout.
- Breadcrumb.
- Theme.
- Responsive navigation.

P2 – Knowledge Management:
- CRUD.
- Categories.
- Tags.
- Publishing.

P3 – Documentation Rendering:
- Markdown.
- Code highlighting.
- Table of Contents.
- Anchor navigation.

P4 – Content Editor:
- Markdown editing.
- Preview.
- Split view.
- Publishing workflow.

P5 – Search:
- Global search.
- Command palette.
- Filters.
- SEO.

P6 – Developer Tools:
- JSON Formatter.
- String Compare.
- JWT Decoder.

P7 – Polish:
- Favorites.
- Recent tools.
- Responsive improvements.
- Performance optimization.

P8 – Future Tools:
- Regex.
- Timestamp.
- UUID.
- Hash.
- XML/YAML.

# 16. Acceptance Criteria

The MVP is complete when:

- Documentation navigation works.
- Knowledge CRUD works.
- Categories and tags work.
- Public published content is accessible.
- Drafts are private.
- Markdown editor works.
- Code highlighting works.
- Table of Contents works.
- Search and filters work.
- Command Palette works.
- JSON Formatter works.
- String Compare works.
- JWT Decoder works locally.
- Owner authentication is secure.
- Light and Dark themes work.
- Responsive layouts work.
- Cloudflare deployment succeeds.
- Database migrations work.
- Automated tests pass.

---