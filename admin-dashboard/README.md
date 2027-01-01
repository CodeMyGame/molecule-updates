# Molecule — Master Admin Dashboard

Multi-tenant administration dashboard for Molecule POS.

### Features
- **All Restaurants Grid**: Real-time cards showing each restaurant's:
  - Daily Revenue (formatted in local currency)
  - Total Orders Today
  - Restaurant Name, Full Address, and Phone
  - License Expiry Date & Status (Active, Warning, Expired)
  - Real-time Day Open / Closed indicator
  - POS App Version and Heartbeat timestamp
- **Restaurant Error Logs**: Click "Error Logs" on any restaurant card to open the dedicated error inspector for that restaurant.
- **License Management**: Browse all license records, inspect every stored field, add a restaurant name, and update cancellation status or the `isUsed` activation flag. Existing records without a status are displayed as active. Clearing `isUsed` makes a key available for activation again.
- **Search & Sort**: Filter by restaurant name, address, or license status. Sort by revenue, name, or expiry date.
- **Zero Build Step**: Standalone static HTML/JS + a shared plain-CSS design system (`public/liquid-glass.css`, Apple HIG / "Liquid Glass" styling with automatic light & dark mode) + Firebase Web SDK.

### Deploy to Firebase Hosting

To deploy manually:
```bash
cd admin-dashboard
firebase deploy --only hosting
```
Or if using a multi-site Firebase Hosting target (e.g. `molecule-admin`):
```bash
firebase target:apply hosting admin molecule-admin
firebase deploy --only hosting:admin
```

License status and restaurant-name updates also require deploying the repository's Firestore rules. The rules allow authorized master admins to update only `restaurantName`, `status`, `isUsed`, and `updatedAt` on license records:
```bash
firebase deploy --only firestore:rules
```

### Automated CI/CD Pipeline (GitHub Actions)

A GitHub Actions workflow is provided in [`.github/workflows/deploy-admin-dashboard.yml`](../.github/workflows/deploy-admin-dashboard.yml):
- **Triggers**: Automatically on push to `main` when `admin-dashboard/**` changes, or manually via `workflow_dispatch`.
- **Secrets Used**: `FIREBASE_SERVICE_ACCOUNT_MOLECULE_E2E95` (already configured in repository secrets).
- **Entry point**: `admin-dashboard`.

