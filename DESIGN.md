# Zevora Design Direction (Apple HIG / macOS & iOS Aesthetic)

## Identity
- **Product:** Zevora Workspace (internal operations, task allocation, project links vault, payment tracker, and client progress portal for a 3-founder fullstack studio).
- **Founders:** Akmal Syailendra Santosa, Mikail Ivan Prasetya, Hanif Sudrajat.
- **Personality:** Calm, crisp, tactile, fast. Built for daily work without visual fatigue.

## Typography
- **Font Family:** `-apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", sans-serif`
- **Headings:** Tight tracking (`-0.02em`), crisp weight hierarchy (`font-semibold` / `font-bold`).
- **Numbers:** `tabular-nums` for currency, dates, points, and progress percentages.

## Color System (Light & Dark Modes)
- **Light Canvas:** `#F5F5F7` (Apple system grouped background), primary cards `#FFFFFF`, hairline border `border-black/5`.
- **Dark Canvas:** `#09090B` (`zinc-950`), primary cards `#18181B` (`zinc-900`), hairline border `border-white/10`.
- **Floating Vibrancy Chrome (Sidebar, Topbar, Modal, Command Palette, Mobile Dock):** `backdrop-blur-xl saturate-150 bg-white/70 dark:bg-zinc-900/70 border border-black/5 dark:border-white/10`.
- **Primary Accent:** Apple Blue (`#0071E3` light / `#0A84FF` dark) reserved for primary actions, active focus states, and key highlights.
- **Semantic Status Colors:** Neutral Slate (Backlog), Blue (Todo), Amber (In Progress), Purple/Indigo (Client Review), Emerald (Done / Paid), Red (Urgent / Overdue).

## Geometry
- **Cards & Containers:** `rounded-2xl` / `rounded-3xl` (Apple squircle feel).
- **Buttons, Pills, Tabs, Badges:** `rounded-full`.

## Physics & Motion
- **Interactive Transitions:** Never use CSS linear/ease transitions on interactive elements. Use Motion (`framer-motion`) with `type: "spring", stiffness: 400, damping: 30`.
- **Tactile Feedback:** `whileTap={{ scale: 0.96 }}` on clickable buttons and interactive cards.
- **Reduced Motion:** Respect `prefers-reduced-motion: reduce`.

## Icons & Components
- **Icons:** Lucide React (`strokeWidth={1.75}`), used only where semantically meaningful.
- **Mobile Modals/Sheets:** `vaul` drawer on mobile viewports; vibrancy dialog on desktop.
- **Command Palette:** `cmdk` (`Cmd+K` / `Ctrl+K`) for rapid navigation and task creation.
